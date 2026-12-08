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

// 헤더 제목(DS-22, DW4-12): 먼 날짜에도 '곧'이라 하지 않는다.
// 약속 날이 오늘이면 '오늘', 내일이면 '내일', 그 밖에는 '다가오는 밥약'
export function meetingHeaderTitle(
    meeting: { isCompleted: boolean; time?: string },
    now: Date = new Date()
) {
    const target = parseMeetingTime(meeting.time ?? '')
    if (!meeting.isCompleted && target) {
        const same = (d: ReturnType<typeof kstParts>) =>
            (target.year === undefined || target.year === d.year) &&
            target.month === d.month &&
            target.day === d.day
        if (same(kstParts(now))) return '오늘 밥약이 있어요'
        if (same(kstParts(new Date(now.getTime() + 24 * 60 * 60 * 1000))))
            return '내일 밥약이 있어요'
    }
    return '다가오는 밥약이에요'
}
