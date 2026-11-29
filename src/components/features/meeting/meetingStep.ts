import { kstParts, parseServerTime } from '@/lib/serverTime'

export const MEETING_STEPS = ['매칭', '약속 잡기', '만남', '식사 완료'] as const

// 약속의 한국 날짜(월·일). 서버 time 은 오프셋 없는 KST 벽시계 ISO('2027-01-02T13:00',
// contracts/time-format.md). 옛 표기 'M월 d일 HH:mm' 도 받는다.
function meetingMonthDay(time: string) {
    const m = /(\d{1,2})월\s*(\d{1,2})일/.exec(time)
    if (m) return { month: Number(m[1]), day: Number(m[2]) }
    if (!/^\d{4}-\d{2}-\d{2}/.test(time.trim())) return null
    const date = parseServerTime(time)
    if (Number.isNaN(date.getTime())) return null
    const { month, day } = kstParts(date)
    return { month, day }
}

// 진행 단계(1부터): 목록의 밥약은 모두 확정된 것(매칭·약속 잡기 끝) → 2.
// 약속 날(한국 날짜)이 되면 '만남' → 3, 약속 시각이 지나면(isCompleted) '식사 완료' → 4 (34번, F67)
export function meetingStep(
    meeting: { isCompleted: boolean; time?: string },
    now: Date = new Date()
) {
    if (meeting.isCompleted) return 4
    const target = meetingMonthDay(meeting.time ?? '')
    if (target) {
        const today = kstParts(now)
        if (target.month === today.month && target.day === today.day) return 3
    }
    return 2
}
