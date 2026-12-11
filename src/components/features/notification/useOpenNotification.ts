import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { AxiosError } from 'axios'

import { client } from '@/apis/client'
import { enterRoomPath } from '@/apis/invitation'
import {
    markAllNotificationsRead,
    markNotificationRead,
    type NotificationItem
} from '@/apis/notification'

import { WAITING_PATH } from '@/lib/pushOpen'

import { isInternalPath, notificationTarget } from './notificationKinds'

// 대기실 경로는 입장 API(enter)를 먼저 불러야 열린다(NotiStoragePage 의 입장 버튼과 같은 순서).
// 그룹 초대 대기실은 /invitation/waiting/g12 (TimeToEat #399). 푸시 서비스 워커와 같은 정규식을 쓴다(C-GP4).
const WAITING = WAITING_PATH

// 대기실이 이미 끝났거나(확정 409, 사라짐 404·410) 다시 열 수 없을 때 받는 응답
const FINISHED_ROOM_STATUS = [404, 409, 410]
export const FINISHED_ROOM_NOTICE =
    '이미 끝난 대기실이에요. 정해진 밥약은 내 밥약에서 볼 수 있어요.'

export type OpenResult = { url: string | null; finished?: boolean }

/**
 * 대기실 입장 API 를 부른다. 이미 끝난 대기실이면 false(확정 409, 사라짐 404·410).
 * 알림함과 참여 완료 대화상자(B-09)가 같이 쓴다.
 */
export async function enterWaitingRoom(
    kind: 'announcement' | 'invitation',
    id: string
): Promise<boolean> {
    return (await enterWaitingRoomResult(kind, id)).entered
}

/** enterWaitingRoom 과 같고, 들어가지 못했으면 그 응답 상태도 준다(404 를 따로 안내하는 곳) */
export async function enterWaitingRoomResult(
    kind: 'announcement' | 'invitation',
    id: string
): Promise<{ entered: true } | { entered: false; status: number }> {
    try {
        await client.post(
            `${import.meta.env.VITE_BASE_API_URL}/${enterRoomPath(kind, id)}`
        )
        return { entered: true }
    } catch (err) {
        const status = (err as AxiosError)?.response?.status
        if (status && FINISHED_ROOM_STATUS.includes(status))
            return { entered: false, status }
        throw err
    }
}

const ALARM_KEY = ['notifications', 'ALARM'] as const
const UNREAD_KEY = ['notifications', 'unread-count'] as const

// 화면을 먼저 읽음으로 바꾸고(낙관적 갱신) 서버 응답 뒤 다시 불러온다.
// 5초 폴링 응답이 낙관적 값을 덮어쓰지 않게 진행 중인 요청을 먼저 취소한다.
function useMarkReadLocally() {
    const queryClient = useQueryClient()
    return async (ids: number[] | 'all') => {
        await Promise.all([
            queryClient.cancelQueries({ queryKey: ALARM_KEY, exact: true }),
            queryClient.cancelQueries({ queryKey: UNREAD_KEY, exact: true })
        ])
        let changed = 0
        queryClient.setQueryData<NotificationItem[]>(ALARM_KEY, list =>
            list?.map(n => {
                if (n.read || (ids !== 'all' && !ids.includes(n.id))) return n
                changed += 1
                return { ...n, read: true }
            })
        )
        queryClient.setQueryData<number>(UNREAD_KEY, count =>
            count === undefined
                ? count
                : ids === 'all'
                  ? 0
                  : Math.max(0, count - changed)
        )
        return changed
    }
}

// 읽음 요청이 실패하면 낙관적으로 바꾼 한 건을 조용히 안 읽음으로 되돌린다(FL-03).
function useRevertReadLocally() {
    const queryClient = useQueryClient()
    return (id: number, changed: number) => {
        let reverted = 0
        queryClient.setQueryData<NotificationItem[]>(ALARM_KEY, list =>
            list?.map(n => {
                if (n.id !== id || !n.read) return n
                reverted += 1
                return { ...n, read: false }
            })
        )
        if (reverted && changed)
            queryClient.setQueryData<number>(UNREAD_KEY, count =>
                count === undefined ? count : count + 1
            )
    }
}

type OpenContext = { readDone: Promise<unknown> | null }

export function useOpenNotification() {
    const goTo = useGoToOpenResult()
    const queryClient = useQueryClient()
    const markLocally = useMarkReadLocally()
    const revertLocally = useRevertReadLocally()
    const refreshList = () =>
        queryClient.invalidateQueries({ queryKey: ['notifications'] })
    return useMutation<OpenResult, Error, NotificationItem, OpenContext>({
        // 읽음 처리는 기다리지 않는다(FL-03). 화면은 바로 읽음으로 바꾸고 요청은 뒤에서 보낸다.
        // 예전에는 읽음 응답이 올 때까지 이동하지 않아 응답이 늦거나 멈추면 화면이 열리지 않았다.
        onMutate: async noti => {
            if (noti.read) return { readDone: null }
            const changed = await markLocally([noti.id])
            const readDone = markNotificationRead(noti.id).catch(() =>
                revertLocally(noti.id, changed)
            )
            return { readDone }
        },
        mutationFn: (noti: NotificationItem) =>
            resolveOpenPath(noti.url, noti.type),
        // 읽음 요청이 끝난 뒤에 목록을 다시 받는다. 먼저 받으면 아직 안 읽은 값으로 잠깐 되돌아간다.
        onSettled: (_data, _error, _noti, context) => {
            if (context?.readDone) void context.readDone.finally(refreshList)
            else void refreshList()
        },
        onSuccess: goTo
    })
}

/**
 * 알림 주소를 열 준비를 한다. 앱 안 경로가 아니면 url null. 대기실이면 입장 API 를 먼저 부르고,
 * 이미 끝난 방이면 finished. 알림함 카드와 푸시 알림(usePushNotificationOpen)이 같이 쓴다.
 */
export async function resolveOpenPath(
    rawUrl: string | null | undefined,
    type?: string
): Promise<OpenResult> {
    const url = isInternalPath(rawUrl)
        ? type
            ? notificationTarget(type, rawUrl)
            : rawUrl
        : null
    const match = url?.split(/[?#]/)[0].match(WAITING)
    if (url && match) {
        // 대기실은 입장(enter)이 끝나야 열리므로 이것만 기다린다
        const [, kind, id] = match
        const entered = await enterWaitingRoom(
            kind as 'announcement' | 'invitation',
            id
        )
        if (!entered) return { url, finished: true }
    }
    return { url }
}

/** resolveOpenPath 결과대로 화면을 옮긴다 */
export function useGoToOpenResult() {
    const navigate = useNavigate()
    return (result: OpenResult) => {
        if (result.finished) {
            // 오류 문구 대신 내 밥약으로 보내고 이유를 알려 준다
            navigate('/meeting', {
                state: { notice: FINISHED_ROOM_NOTICE }
            })
            return
        }
        if (result.url) navigate(result.url)
    }
}

export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient()
    const markLocally = useMarkReadLocally()
    return useMutation({
        mutationFn: async ({
            unreadIds,
            upToId
        }: {
            unreadIds: number[]
            upToId?: number
        }) => {
            await markLocally('all')
            await markAllNotificationsRead(unreadIds, upToId)
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })
}
