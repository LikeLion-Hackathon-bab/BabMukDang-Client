import { kstParts } from '@/lib/serverTime'
import { parseMeetingTime } from './meetingTime'

export const MEETING_STEPS = ['매칭', '약속 잡기', '만남', '식사 완료'] as const

// 진행 단계(1부터): 목록의 밥약은 모두 확정된 것(매칭·약속 잡기 끝) → 2.
// 약속 날(한국 날짜)이 되면 '만남' → 3, 약속 시각이 지나면(isCompleted) '식사 완료' → 4 (34번, F67)
export function meetingStep(
    meeting: { isCompleted: boolean; time?: string },
    now: Date = new Date()
) {
    if (meeting.isCompleted) return 4
    const target = parseMeetingTime(meeting.time ?? '')
    if (target) {
        const today = kstParts(now)
        // ISO 는 연도까지 비교. 서버 값 'M월 d일 HH:mm' 은 연도가 없어 월·일만 본다
        // (서버는 지난 약속을 isCompleted 로 따로 알려 주므로 같은 월·일의 다른 해 예정 약속만 오판할 수 있다)
        const sameYear = target.year === undefined || target.year === today.year
        if (
            sameYear &&
            target.month === today.month &&
            target.day === today.day
        )
            return 3
    }
    return 2
}
