import { describe, expect, it } from 'vitest'
import { formatMeetingClock, formatMeetingDate } from './meetingTime'

// 시안 1881:12892 날짜 칸. TZ 와 상관없이 한국 시각(contracts/time-format.md)
describe('meetingTime', () => {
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
    })
    it('자정과 정오는 12시로', () => {
        expect(formatMeetingClock('2027-01-02T00:05')).toBe('오전 12:05')
        expect(formatMeetingClock('2027-01-02T12:00')).toBe('오후 12:00')
    })
    it('읽을 수 없는 값은 날짜는 원문, 시각은 비움', () => {
        expect(formatMeetingDate('곧')).toBe('곧')
        expect(formatMeetingClock('곧')).toBe('')
    })
})
