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

import { isInternalPath } from './notificationKinds'

// 대기실 경로는 입장 API(enter)를 먼저 불러야 열린다(NotiStoragePage 의 입장 버튼과 같은 순서).
// 그룹 초대 대기실은 /invitation/waiting/g12 (TimeToEat #399)
const WAITING = /^\/(announcement|invitation)\/waiting\/(\d+|g\d+)$/

// 대기실이 이미 끝났거나(확정 409, 사라짐 404·410) 다시 열 수 없을 때 받는 응답
const FINISHED_ROOM_STATUS = [404, 409, 410]
export const FINISHED_ROOM_NOTICE =
    '이미 끝난 대기실이에요. 정해진 약속은 내 밥약에서 볼 수 있어요.'

type OpenResult = { url: string | null; finished?: boolean }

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
    }
}

export function useOpenNotification() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const markLocally = useMarkReadLocally()
    return useMutation({
        mutationFn: async (noti: NotificationItem): Promise<OpenResult> => {
            if (!noti.read) {
                await markLocally([noti.id])
                // 읽음 실패로 이동까지 막지 않는다. 다음 목록 갱신 때 서버 상태로 돌아온다.
                await markNotificationRead(noti.id).catch(() => undefined)
            }
            const url = isInternalPath(noti.url) ? noti.url : null
            const match = url?.match(WAITING)
            if (match) {
                const [, kind, id] = match
                const entered = await enterWaitingRoom(
                    kind as 'announcement' | 'invitation',
                    id
                )
                if (!entered) return { url, finished: true }
            }
            return { url }
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        onSuccess: (result: OpenResult) => {
            if (result.finished) {
                // 오류 문구 대신 내 밥약으로 보내고 이유를 알려 준다
                navigate('/meeting', {
                    state: { notice: FINISHED_ROOM_NOTICE }
                })
                return
            }
            if (result.url) navigate(result.url)
        }
    })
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
