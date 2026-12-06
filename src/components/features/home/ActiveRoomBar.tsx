import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { client } from '@/apis/client'
import type { BaseResponse } from '@/apis/dto'
import { pollWhileOnline } from '@/lib/networkStatus'
import { activeRoomBarText, activeRoomsOf } from '@/lib/activeRooms'
import {
    FINISHED_ROOM_NOTICE,
    enterWaitingRoomResult
} from '@/components/features/notification/useOpenNotification'
import type { WaitingRoom } from '@/components/features/notification/WaitingRoomList'

const api = import.meta.env.VITE_BASE_API_URL

// 홈 위 "약속을 정하는 중" 띠(B-04). 알림함과 같은 키라 요청이 하나로 합쳐진다.
// 홈에서는 30초마다만 다시 묻는다(알림함은 5초)
export function ActiveRoomBar() {
    const navigate = useNavigate()
    const queryClient = useQueryClient()
    const poll = pollWhileOnline(30_000)
    const rooms = useQuery({
        queryKey: ['waiting-rooms'],
        queryFn: async () =>
            (
                await client.get<
                    BaseResponse<{ id: number; location: string }[]>
                >(`${api}/meetings/rooms`)
            ).data.data,
        refetchInterval: poll
    })
    const invitations = useQuery({
        queryKey: ['accepted-invitation-rooms'],
        queryFn: async () =>
            (
                await client.get<BaseResponse<number[]>>(
                    `${api}/invitations/accepted`
                )
            ).data.data,
        refetchInterval: poll
    })
    const groupRooms = useQuery({
        queryKey: ['invitation-group-rooms'],
        queryFn: async () =>
            (
                await client.get<BaseResponse<number[]>>(
                    `${api}/invitations/groups/rooms`
                )
            ).data.data,
        refetchInterval: poll
    })
    // 대기실은 입장 API 를 먼저 불러야 열린다. 끝난 방이면 내 밥약으로 보내고 이유를 알려 준다
    const enter = useMutation({
        mutationFn: async (room: WaitingRoom) => ({
            room,
            result: await enterWaitingRoomResult(room.kind, String(room.id))
        }),
        onSuccess: ({ room, result }) => {
            if (result.entered) {
                navigate(`/${room.kind}/waiting/${room.id}`)
                return
            }
            queryClient.invalidateQueries({ queryKey: ['waiting-rooms'] })
            queryClient.invalidateQueries({
                queryKey: ['accepted-invitation-rooms']
            })
            queryClient.invalidateQueries({
                queryKey: ['invitation-group-rooms']
            })
            navigate('/meeting', { state: { notice: FINISHED_ROOM_NOTICE } })
        }
    })
    const active = activeRoomsOf(invitations.data, groupRooms.data, rooms.data)
    const text = activeRoomBarText(active)
    if (!text) return null
    const many = active.length > 1
    // 두 줄까지 보이고, 오른쪽 안내는 화살표만 둔다(뜻은 aria-label 로 읽힌다)
    return (
        <button
            type="button"
            disabled={enter.isPending}
            onClick={() =>
                many ? navigate('/noti?rooms=1') : enter.mutate(active[0])
            }
            aria-label={`${text}. ${many ? '알림함에서 대기실 고르기' : '대기실로 돌아가기'}`}
            className="bg-primary-100 text-primary-800 rounded-12 mx-20 mb-12 flex min-h-44 w-[calc(100%-40px)] flex-row items-center justify-between gap-8 px-16 py-10 text-left disabled:opacity-60">
            <span className="text-body2-semibold line-clamp-2 min-w-0 break-keep">
                {text}
            </span>
            <span
                aria-hidden="true"
                className="text-body1-semibold shrink-0">
                ›
            </span>
        </button>
    )
}
