import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { client } from '@/apis/client'
import {
    markAllNotificationsRead,
    markNotificationRead,
    type NotificationItem
} from '@/apis/notification'

import { isInternalPath } from './notificationKinds'

// 대기실 경로는 입장 API(enter)를 먼저 불러야 열린다(NotiStoragePage 의 입장 버튼과 같은 순서).
const WAITING = /^\/(announcement|invitation)\/waiting\/(\d+)$/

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
        mutationFn: async (noti: NotificationItem) => {
            if (!noti.read) {
                await markLocally([noti.id])
                // 읽음 실패로 이동까지 막지 않는다. 다음 목록 갱신 때 서버 상태로 돌아온다.
                await markNotificationRead(noti.id).catch(() => undefined)
            }
            const url = isInternalPath(noti.url) ? noti.url : null
            const match = url?.match(WAITING)
            if (match) {
                const [, kind, id] = match
                const enterPath =
                    kind === 'announcement'
                        ? `meetings/rooms/${id}/enter`
                        : `invitations/${id}/enter`
                await client.post(
                    `${import.meta.env.VITE_BASE_API_URL}/${enterPath}`
                )
            }
            return url
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        onSuccess: url => {
            if (url) navigate(url)
        }
    })
}

export function useMarkAllNotificationsRead() {
    const queryClient = useQueryClient()
    const markLocally = useMarkReadLocally()
    return useMutation({
        mutationFn: async (unreadIds: number[]) => {
            await markLocally('all')
            await markAllNotificationsRead(unreadIds)
        },
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })
}
