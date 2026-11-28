import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { AxiosError } from 'axios'

import { client } from '@/apis/client'
import {
    markNotificationRead,
    type NotificationItem
} from '@/apis/notification'

// 대기실 경로는 입장 API(enter)를 먼저 불러야 열린다(NotiStoragePage 의 입장 버튼과 같은 순서).
const WAITING = /^\/(announcement|invitation)\/waiting\/(\d+)$/

// 대기실이 이미 끝났거나(확정 409, 사라짐 404·410) 다시 열 수 없을 때 받는 응답
const FINISHED_ROOM_STATUS = [404, 409, 410]
export const FINISHED_ROOM_NOTICE =
    '이미 끝난 대기실이에요. 정해진 약속은 내 밥약에서 볼 수 있어요.'

type OpenResult = { url: string | null; finished?: boolean }

export function useOpenNotification() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (noti: NotificationItem): Promise<OpenResult> => {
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
                try {
                    await client.post(
                        `${import.meta.env.VITE_BASE_API_URL}/${enterPath}`
                    )
                } catch (err) {
                    const status = (err as AxiosError)?.response?.status
                    if (status && FINISHED_ROOM_STATUS.includes(status))
                        return { url: noti.url, finished: true }
                    throw err
                }
            }
            return { url: noti.url }
        },
        onSuccess: (result: OpenResult) => {
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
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
