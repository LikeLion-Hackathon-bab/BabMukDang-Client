export const MEETING_STEPS = ['매칭', '약속 잡기', '만남', '식사 완료'] as const

// 한국 날짜(월·일). 서버 time 은 'M월 d일 HH:mm'(Asia/Seoul)
function seoulMonthDay(now: Date) {
    const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Seoul',
        month: 'numeric',
        day: 'numeric'
    }).formatToParts(now)
    const get = (type: string) =>
        Number(parts.find(part => part.type === type)?.value)
    return { month: get('month'), day: get('day') }
}

// 진행 단계(1부터): 목록의 밥약은 모두 확정된 것(매칭·약속 잡기 끝) → 2.
// 약속 날(한국 날짜)이 되면 '만남' → 3, 약속 시각이 지나면(isCompleted) '식사 완료' → 4 (34번, F67)
export function meetingStep(
    meeting: { isCompleted: boolean; time?: string },
    now: Date = new Date()
) {
    if (meeting.isCompleted) return 4
    const m = /(\d{1,2})월\s*(\d{1,2})일/.exec(meeting.time ?? '')
    if (m) {
        const today = seoulMonthDay(now)
        if (Number(m[1]) === today.month && Number(m[2]) === today.day) return 3
    }
    return 2
}
