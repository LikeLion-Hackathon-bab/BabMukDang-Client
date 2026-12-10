import { describe, expect, it } from 'vitest'
import { parseServerTime } from '@/lib/serverTime'
import {
    defaultMeetingAt,
    earliestOpenMinute,
    normalizeMeetingAt,
    fromMeetingAt,
    isHourDisabled,
    isMeridiemDisabled,
    isMinuteDisabled,
    isPastMeetingAt,
    isDayDisabled,
    isTooSoonMeetingAt,
    earliestOpenSlot,
    meetingDayOf,
    recruitDeadline,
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
    it('지금부터 40분이 안 남은 오전/오후·시·분은 고를 수 없다(N-B2)', () => {
        // 14:07 + 40분 = 14:47 → 14:50부터
        expect(isMeridiemDisabled('AM', now)).toBe(true)
        expect(isMeridiemDisabled('PM', now)).toBe(false)
        expect(isHourDisabled('PM', 1, now)).toBe(true)
        expect(isHourDisabled('PM', 2, now)).toBe(false) // 14:50·14:55가 남음
        expect(isHourDisabled('PM', 12, now)).toBe(true)
        expect(
            isMinuteDisabled({ meridiem: 'PM', hour12: 2, minute: 45 }, now)
        ).toBe(true)
        expect(
            isMinuteDisabled({ meridiem: 'PM', hour12: 2, minute: 50 }, now)
        ).toBe(false)
    })
    it('내일은 자정 직후만 40분 규칙에 걸린다(N-B3)', () => {
        expect(isMeridiemDisabled('AM', now, 1)).toBe(false)
        const late = parseServerTime('2026-11-28T23:50:00').getTime()
        expect(isDayDisabled(0, late)).toBe(true)
        expect(isDayDisabled(1, late)).toBe(false)
        expect(
            isMinuteDisabled(
                { meridiem: 'AM', hour12: 12, minute: 25 },
                late,
                1
            )
        ).toBe(true)
        // 딱 40분인 칸은 1분 여유 때문에 막히고 그다음 칸부터 열린다
        expect(
            isMinuteDisabled(
                { meridiem: 'AM', hour12: 12, minute: 30 },
                late,
                1
            )
        ).toBe(true)
        expect(
            isMinuteDisabled(
                { meridiem: 'AM', hour12: 12, minute: 35 },
                late,
                1
            )
        ).toBe(false)
    })
    it('내일 값은 내일 날짜로 보내고, 날짜로 오늘/내일을 안다', () => {
        expect(
            toMeetingAt({ meridiem: 'PM', hour12: 12, minute: 0 }, now, 1)
        ).toBe('2026-11-29T12:00')
        // 달이 바뀌어도 다음 날
        const monthEnd = parseServerTime('2026-11-30T10:00:00').getTime()
        expect(
            toMeetingAt({ meridiem: 'AM', hour12: 9, minute: 0 }, monthEnd, 1)
        ).toBe('2026-12-01T09:00')
        expect(meetingDayOf('2026-11-28T19:00', now)).toBe(0)
        expect(meetingDayOf('2026-11-29T19:00', now)).toBe(1)
        expect(meetingDayOf('2026-11-30T19:00', now)).toBeNull()
    })
    it('날짜를 바꿔 고를 수 없는 시각이 되면 그 날 가장 이른 시각으로', () => {
        expect(
            earliestOpenSlot({ meridiem: 'AM', hour12: 9, minute: 0 }, now, 0)
        ).toEqual({ meridiem: 'PM', hour12: 2, minute: 50 })
        expect(
            earliestOpenSlot({ meridiem: 'AM', hour12: 9, minute: 0 }, now, 1)
        ).toEqual({ meridiem: 'AM', hour12: 9, minute: 0 })
    })
    it('모집 마감은 2시간 뒤와 만나기 30분 전 중 이른 쪽', () => {
        const ms = (kst: string) => parseServerTime(kst).getTime()
        expect(recruitDeadline('2026-11-28T15:30', now)).toBe(
            ms('2026-11-28T15:00:00')
        )
        expect(recruitDeadline('2026-11-29T12:00', now)).toBe(
            ms('2026-11-28T16:07:00')
        )
    })
    it('지난 값(시트를 연 채 시간이 지남)은 지난 것으로 본다', () => {
        expect(isPastMeetingAt('2026-11-28T14:05', now)).toBe(true)
        expect(isPastMeetingAt('2026-11-28T14:07', now)).toBe(true)
        expect(isPastMeetingAt('2026-11-28T14:10', now)).toBe(false)
        expect(isPastMeetingAt('', now)).toBe(true)
        expect(isTooSoonMeetingAt('2026-11-28T14:45', now)).toBe(true)
        expect(isTooSoonMeetingAt('2026-11-28T14:50', now)).toBe(false)
    })
    it('처음 값은 40분 뒤 이후 30분 단위, 늦은 밤이면 내일', () => {
        expect(defaultMeetingAt(now)).toBe('2026-11-28T15:00')
        expect(
            defaultMeetingAt(parseServerTime('2026-11-28T23:40:00').getTime())
        ).toBe('2026-11-29T00:30')
        expect(
            defaultMeetingAt(parseServerTime('2026-11-28T23:10:00').getTime())
        ).toBe('2026-11-29T00:00')
    })
    it('값의 날짜가 오늘·내일이 아니면 기본값으로 바꾼다(R1)', () => {
        // 어제 22:30을 둔 채 오늘 14:07이 됨
        expect(normalizeMeetingAt('2026-11-27T22:30', now)).toBe(
            '2026-11-28T15:00'
        )
        expect(normalizeMeetingAt('', now)).toBe('2026-11-28T15:00')
        // 오늘·내일 값은 그대로(지난 시간 안내가 맡는다)
        expect(normalizeMeetingAt('2026-11-28T09:00', now)).toBe(
            '2026-11-28T09:00'
        )
        expect(normalizeMeetingAt('2026-11-29T09:00', now)).toBe(
            '2026-11-29T09:00'
        )
    })
    it('오전/오후·시를 바꿔 고를 수 없는 분이 되면 그 시의 가장 이른 분으로(R4)', () => {
        expect(
            earliestOpenMinute({ meridiem: 'PM', hour12: 2, minute: 5 }, now)
        ).toEqual({ meridiem: 'PM', hour12: 2, minute: 50 })
        expect(
            earliestOpenMinute({ meridiem: 'PM', hour12: 3, minute: 5 }, now)
        ).toEqual({ meridiem: 'PM', hour12: 3, minute: 5 })
        // 시 전체가 막혔으면 그대로
        expect(
            earliestOpenMinute({ meridiem: 'PM', hour12: 1, minute: 0 }, now)
        ).toEqual({ meridiem: 'PM', hour12: 1, minute: 0 })
    })
})

describe('분 중간에 연 시트: 열린 칸은 보낼 때도 통과한다', () => {
    // 11:50:30 이면 12:30 은 40분이 안 남았다(39분 30초). 칸도 막혀야 보낼 때 막히는 일이 없다
    const midMinute = parseServerTime('2026-11-28T11:50:30').getTime()
    it('12:30 칸은 막히고 12:40 칸은 열린다', () => {
        expect(
            isMinuteDisabled(
                { meridiem: 'PM', hour12: 12, minute: 30 },
                midMinute
            )
        ).toBe(true)
        expect(
            isMinuteDisabled(
                { meridiem: 'PM', hour12: 12, minute: 40 },
                midMinute
            )
        ).toBe(false)
        expect(isTooSoonMeetingAt('2026-11-28T12:30', midMinute)).toBe(true)
        expect(isTooSoonMeetingAt('2026-11-28T12:40', midMinute)).toBe(false)
    })
    it('기본값도 40분 뒤 이후 가장 가까운 30분 단위', () => {
        expect(defaultMeetingAt(midMinute)).toBe('2026-11-28T13:00')
        // 딱 11:50:00 이어도 12:30 칸은 1분 여유로 막는다(화면 시각이 최대 30초 늦고 요청도 시간이 걸린다)
        const onMinute = parseServerTime('2026-11-28T11:50:00').getTime()
        expect(
            isMinuteDisabled(
                { meridiem: 'PM', hour12: 12, minute: 30 },
                onMinute
            )
        ).toBe(true)
        expect(
            isMinuteDisabled(
                { meridiem: 'PM', hour12: 12, minute: 35 },
                onMinute
            )
        ).toBe(false)
        // 30초 늦게 보내도 12:35 는 40분이 넘게 남는다
        expect(isTooSoonMeetingAt('2026-11-28T12:35', onMinute + 30_000)).toBe(
            false
        )
        expect(defaultMeetingAt(onMinute)).toBe('2026-11-28T13:00')
    })
})
