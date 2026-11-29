import { describe, expect, it } from 'vitest'
import { parseServerTime } from '@/lib/serverTime'
import {
    defaultMeetingAt,
    fromMeetingAt,
    isHourDisabled,
    isMeridiemDisabled,
    isMinuteDisabled,
    isPastMeetingAt,
    toMeetingAt
} from './announcementMeetingTime'

// 지금 = 한국 시각 2026-11-28 14:07
const now = parseServerTime('2026-11-28T14:07:00').getTime()

describe('공고 시간 입력(피그마 1614:15163, 오늘 기준)', () => {
    it('보내는 값은 예전 datetime-local과 같은 YYYY-MM-DDTHH:mm(오늘, KST)', () => {
        expect(toMeetingAt({ meridiem: 'PM', hour12: 7, minute: 0 }, now)).toBe(
            '2026-11-28T19:00'
        )
        expect(
            toMeetingAt({ meridiem: 'AM', hour12: 12, minute: 5 }, now)
        ).toBe('2026-11-28T00:05')
        expect(
            toMeetingAt({ meridiem: 'PM', hour12: 12, minute: 30 }, now)
        ).toBe('2026-11-28T12:30')
    })
    it('브라우저 시간대가 달라도 날짜는 한국 날짜(UTC 15시 = KST 다음날 0시)', () => {
        const utcLate = Date.parse('2026-11-28T15:10:00Z')
        expect(
            toMeetingAt({ meridiem: 'AM', hour12: 9, minute: 0 }, utcLate)
        ).toBe('2026-11-29T09:00')
    })
    it('값을 오전/오후·시·분으로 되돌린다', () => {
        expect(fromMeetingAt('2026-11-28T00:05')).toEqual({
            meridiem: 'AM',
            hour12: 12,
            minute: 5
        })
        expect(fromMeetingAt('2026-11-28T19:30:00')).toEqual({
            meridiem: 'PM',
            hour12: 7,
            minute: 30
        })
        expect(fromMeetingAt('')).toBeNull()
    })
    it('오늘 이미 지난 오전/오후·시·분은 고를 수 없다', () => {
        expect(isMeridiemDisabled('AM', now)).toBe(true)
        expect(isMeridiemDisabled('PM', now)).toBe(false)
        expect(isHourDisabled('PM', 1, now)).toBe(true)
        expect(isHourDisabled('PM', 2, now)).toBe(false) // 14:10~14:55가 남음
        expect(isHourDisabled('PM', 12, now)).toBe(true)
        expect(
            isMinuteDisabled({ meridiem: 'PM', hour12: 2, minute: 5 }, now)
        ).toBe(true)
        expect(
            isMinuteDisabled({ meridiem: 'PM', hour12: 2, minute: 10 }, now)
        ).toBe(false)
    })
    it('지난 값(시트를 연 채 시간이 지남)은 지난 것으로 본다', () => {
        expect(isPastMeetingAt('2026-11-28T14:05', now)).toBe(true)
        expect(isPastMeetingAt('2026-11-28T14:07', now)).toBe(true)
        expect(isPastMeetingAt('2026-11-28T14:10', now)).toBe(false)
        expect(isPastMeetingAt('', now)).toBe(true)
    })
    it('처음 값은 다음 30분 단위, 자정 직전이면 5분 단위, 남은 칸이 없으면 빈 값', () => {
        expect(defaultMeetingAt(now)).toBe('2026-11-28T14:30')
        expect(
            defaultMeetingAt(parseServerTime('2026-11-28T23:40:00').getTime())
        ).toBe('2026-11-28T23:45')
        expect(
            defaultMeetingAt(parseServerTime('2026-11-28T23:57:00').getTime())
        ).toBe('')
    })
})
