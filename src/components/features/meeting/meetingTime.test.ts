import { describe, expect, it } from 'vitest'
import {
    formatMeetingClock,
    formatMeetingDate,
    parseMeetingTime,
    upcomingMeeting
} from './meetingTime'

// 시안 1881:12892 날짜 칸. TZ=UTC·Asia/Seoul·America/Los_Angeles 어디서 돌려도 같은 한국 시각
describe('meetingTime: 서버 실제 형식 M월 d일 HH:mm (contracts/invitation-result.md §3)', () => {
    it('날짜 칸 위는 M월 D일', () => {
        expect(formatMeetingDate('12월 1일 13:00')).toBe('12월 1일')
        expect(formatMeetingDate('11월 30일 04:55')).toBe('11월 30일')
    })
    it('날짜 칸 아래는 오전/오후 h:mm, 이미 KST 라 시간대 변환 없음', () => {
        expect(formatMeetingClock('12월 1일 13:00')).toBe('오후 1:00')
        expect(formatMeetingClock('11월 30일 04:55')).toBe('오전 4:55')
        expect(formatMeetingClock('8월 27일 14:30')).toBe('오후 2:30')
    })
    it('자정과 정오는 12시로', () => {
        expect(formatMeetingClock('1월 2일 00:05')).toBe('오전 12:05')
        expect(formatMeetingClock('1월 2일 12:00')).toBe('오후 12:00')
    })
    it('연도는 없고 시각이 없으면 아래 칸은 비움', () => {
        expect(parseMeetingTime('12월 1일 13:00')).toEqual({
            month: 12,
            day: 1,
            hour: 13,
            minute: 0
        })
        expect(formatMeetingDate('12월 1일')).toBe('12월 1일')
        expect(formatMeetingClock('12월 1일')).toBe('')
    })
})

describe('meetingTime: ISO(KST 벽시계) 도 받는다', () => {
    it('날짜는 M월 D일', () => {
        expect(formatMeetingDate('2027-08-27T14:30')).toBe('8월 27일')
        expect(formatMeetingDate('2027-01-02T13:00:00')).toBe('1월 2일')
        // UTC 로는 1월 1일 15:30 이지만 한국은 1월 2일 00:30
        expect(formatMeetingDate('2027-01-01T15:30:00Z')).toBe('1월 2일')
    })
    it('시각은 오전/오후 h:mm, 정각에 0분이 붙지 않는다', () => {
        expect(formatMeetingClock('2027-08-27T14:30')).toBe('오후 2:30')
        expect(formatMeetingClock('2027-01-02T13:00')).toBe('오후 1:00')
        expect(formatMeetingClock('2027-01-02T09:05')).toBe('오전 9:05')
        expect(formatMeetingClock('2027-01-02T00:05')).toBe('오전 12:05')
        expect(formatMeetingClock('2027-01-02T12:00')).toBe('오후 12:00')
    })
    it('읽을 수 없는 값은 날짜는 원문, 시각은 비움', () => {
        expect(formatMeetingDate('곧')).toBe('곧')
        expect(formatMeetingClock('곧')).toBe('')
    })
})

describe('upcomingMeeting: 내림차순 목록에서 가장 가까운 예정 약속(F67)', () => {
    it('예정 두 건이면 뒤(더 가까운) 것을 고른다', () => {
        const list = [
            { id: 20, time: '12월 20일 12:00', isCompleted: false },
            { id: 1, time: '12월 1일 13:00', isCompleted: false },
            { id: 9, time: '11월 3일 12:00', isCompleted: true }
        ]
        expect(upcomingMeeting(list)?.id).toBe(1)
    })
    it('모두 지났거나 비면 없음', () => {
        expect(upcomingMeeting([{ id: 9, isCompleted: true }])).toBeUndefined()
        expect(upcomingMeeting([])).toBeUndefined()
    })
})

describe('meetingHeaderTitle (DS-22)', async () => {
    const { meetingHeaderTitle } = await import('./meetingStep')
    // 2026-12-05 12:00 KST
    const now = new Date('2026-12-05T03:00:00Z')
    it('오늘·내일·그 밖을 나눈다', () => {
        expect(
            meetingHeaderTitle(
                { isCompleted: false, time: '12월 5일 18:00' },
                now
            )
        ).toBe('오늘 밥약이 있어요')
        expect(
            meetingHeaderTitle(
                { isCompleted: false, time: '12월 6일 09:00' },
                now
            )
        ).toBe('내일 밥약이 있어요')
        expect(
            meetingHeaderTitle(
                { isCompleted: false, time: '1월 2일 13:00' },
                now
            )
        ).toBe('다가오는 밥약이에요')
        expect(meetingHeaderTitle({ isCompleted: false, time: '' }, now)).toBe(
            '다가오는 밥약이에요'
        )
    })
})
