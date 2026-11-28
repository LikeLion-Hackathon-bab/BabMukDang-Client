import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { client } from '@/apis/client'
import {
    markNotificationRead,
    type NotificationItem
} from '@/apis/notification'

// 대기실 경로는 입장 API(enter)를 먼저 불러야 열린다(NotiStoragePage 의 입장 버튼과 같은 순서).
const WAITING = /^\/(announcement|invitation)\/waiting\/(\d+)$/

export function useOpenNotification() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (noti: NotificationItem) => {
            if (!noti.read) {
                await markNotificationRead(noti.id).catch(() => undefined)
            }
            const match = noti.url?.match(WAITING)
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
            return noti.url
        },
        onSuccess: url => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
            if (url) navigate(url)
        }
    })
}
