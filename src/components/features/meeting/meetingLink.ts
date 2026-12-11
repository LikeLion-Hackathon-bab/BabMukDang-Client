// 알림이 여는 밥약 주소(Spring MeetingDirectory: /meeting?type=ANNOUNCEMENT&id=12)를
// 밥약 화면의 상세 주소 값(?detail=ANNOUNCEMENT:12, meetingKey 와 같은 모양)으로 바꾼다.
// 확정·전날·1시간 전·취소·빠짐 알림을 누르면 목록이 아닌 그 밥약 상세가 열려야 한다(C-GP1).
const MEETING_TYPES = [
    'ANNOUNCEMENT',
    'INVITATION',
    'INVITATION_GROUP'
] as const

export function meetingDetailFromLink(
    type: string | null,
    id: string | null
): string | null {
    if (!type || !id) return null
    if (!(MEETING_TYPES as readonly string[]).includes(type)) return null
    if (!/^[1-9]\d{0,17}$/.test(id)) return null
    return `${type}:${id}`
}
