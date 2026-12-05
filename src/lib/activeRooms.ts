import type { WaitingRoom } from '@/components/features/notification/WaitingRoomList'

// 진행 중인 대기실 목록. 알림함과 홈 띠가 같은 순서로 쓴다(초대 → 그룹 초대 → 공고)
export function activeRoomsOf(
    invitations: number[] | undefined,
    groups: number[] | undefined,
    announcements: { id: number; location: string }[] | undefined
): WaitingRoom[] {
    return [
        ...(invitations ?? []).map(id => ({
            kind: 'invitation' as const,
            id
        })),
        ...(groups ?? []).map(id => ({
            kind: 'invitation' as const,
            id: `g${id}`
        })),
        ...(announcements ?? []).map(room => ({
            kind: 'announcement' as const,
            id: room.id,
            location: room.location
        }))
    ]
}

// 홈 띠 문구. 하나면 그 방으로, 여럿이면 알림함 목록으로 보낸다.
// 좁은 화면(320px)에서도 개수·동네가 잘리지 않게 짧게 쓴다
export function activeRoomBarText(rooms: WaitingRoom[]): string | null {
    if (rooms.length === 0) return null
    if (rooms.length > 1) return `대기실 ${rooms.length}곳에서 약속 정하는 중`
    const [room] = rooms
    if (room.kind === 'announcement' && room.location)
        return `${room.location} 약속 정하는 중`
    return '대기실에서 약속 정하는 중'
}
