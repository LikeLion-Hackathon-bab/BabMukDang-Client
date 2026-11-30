import { MatchingIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import type { NotificationItem } from '@/apis/notification'

export interface WaitingRoom {
    kind: 'announcement' | 'invitation'
    // 그룹 초대 대기실은 'g12' 처럼 g+그룹 id(TimeToEat #399)
    id: number | string
    location?: string
}

// 알림 카드 url 이 이미 같은 대기실을 가리키면 그 대기실은 따로 보이지 않는다(13번 검증 결함 4).
export function roomsWithoutNotification(
    rooms: WaitingRoom[],
    notifications: NotificationItem[]
): WaitingRoom[] {
    const linked = new Set(
        notifications
            .map(n => n.url)
            .filter((url): url is string => Boolean(url))
    )
    return rooms.filter(r => !linked.has(`/${r.kind}/waiting/${r.id}`))
}

// 알림을 지웠거나 알림이 아직 없는 진행 중 대기실. 알림 카드와 같은 모양으로 보인다.
export function WaitingRoomList({
    rooms,
    disabled,
    onEnter
}: {
    rooms: WaitingRoom[]
    disabled: boolean
    onEnter: (room: WaitingRoom) => void
}) {
    if (rooms.length === 0) return null
    return (
        <section
            aria-labelledby="waiting-room-heading"
            className="flex flex-col">
            <h2
                id="waiting-room-heading"
                className="text-body2-semibold text-gray-6 px-20 pt-16 pb-8">
                진행 중인 대기실
            </h2>
            <ul className="flex flex-col">
                {rooms.map(room => {
                    const title =
                        room.kind === 'invitation'
                            ? '초대 대기실'
                            : `${room.location || '밥약'} 공고 대기실`
                    const body =
                        room.kind === 'invitation'
                            ? '초대가 수락됐어요. 대기실에서 함께 약속을 정해 보세요.'
                            : '모집이 끝났어요. 대기실에서 함께 약속을 정해 보세요.'
                    return (
                        <li key={`${room.kind}-${room.id}`}>
                            <button
                                type="button"
                                disabled={disabled}
                                onClick={() => onEnter(room)}
                                aria-label={`${title} 입장`}
                                className="bg-gray-1 flex min-h-44 w-full flex-col gap-10 px-20 py-16 text-left disabled:opacity-60">
                                <span className="flex flex-row items-center gap-8">
                                    <MatchingIcon
                                        bgcolor={COLORS.primary100}
                                        strokecolor={COLORS.primaryMain}
                                    />
                                    <span className="text-body1-semibold text-gray-7">
                                        {title}
                                    </span>
                                </span>
                                <span className="text-caption-medium text-gray-5 w-full">
                                    {body}
                                </span>
                            </button>
                        </li>
                    )
                })}
            </ul>
        </section>
    )
}
