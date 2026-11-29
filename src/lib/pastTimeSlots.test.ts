import { describe, expect, it } from 'vitest'
import {
    msUntilNextSlot,
    pastCutoffMinutes,
    pastSlots,
    toRoomDateKey
} from './pastTimeSlots'

// 2026-11-29 13:10:00 KST = 04:10:00Z
const at = (iso: string) => Date.parse(iso)
const now = at('2026-11-29T04:10:00Z')

describe('pastTimeSlots (F62)', () => {
    it('날짜 형식', () => {
        expect(toRoomDateKey('26. 11. 29')).toBe('2026-11-29')
        expect(toRoomDateKey('2026-11-29')).toBe('2026-11-29')
        expect(toRoomDateKey('')).toBe('')
        expect(toRoomDateKey(undefined)).toBe('')
    })

    it('오늘이면 지금(분), 내일·날짜 모름은 막지 않음, 어제는 전부 지남', () => {
        expect(pastCutoffMinutes('26. 11. 29', now)).toBe(13 * 60 + 10)
        expect(pastCutoffMinutes('26. 11. 30', now)).toBe(-Infinity)
        expect(pastCutoffMinutes(null, now)).toBe(-Infinity)
        expect(pastCutoffMinutes('26. 11. 28', now)).toBe(Infinity)
    })

    it('한국 날짜로 본다: UTC 전날 23:30 은 KST 오늘 08:30', () => {
        expect(
            pastCutoffMinutes('26. 11. 29', at('2026-11-28T23:30:00Z'))
        ).toBe(8 * 60 + 30)
    })

    it('경계: 13:00:00 이면 13:00 칸은 지남, 12:59:59 이면 아님', () => {
        // 8시부터 30분 칸: 13:00 칸은 10번
        const at1300 = pastSlots(
            32,
            8,
            2,
            pastCutoffMinutes('26. 11. 29', at('2026-11-29T04:00:00Z'))
        )
        expect(at1300[9]).toBe(true)
        expect(at1300[10]).toBe(true)
        expect(at1300[11]).toBe(false)
        const at1259 = pastSlots(
            32,
            8,
            2,
            pastCutoffMinutes('26. 11. 29', at('2026-11-29T03:59:59Z'))
        )
        expect(at1259[10]).toBe(false)
        expect(at1259[9]).toBe(true)
    })

    it('내일은 하나도 안 막고, 어제는 전부 막는다', () => {
        expect(pastSlots(4, 8, 2, -Infinity)).toEqual([
            false,
            false,
            false,
            false
        ])
        expect(pastSlots(2, 8, 2, Infinity)).toEqual([true, true])
    })

    it('다음 칸 경계까지 남은 시간', () => {
        expect(msUntilNextSlot(now)).toBe(20 * 60 * 1000)
        expect(msUntilNextSlot(at('2026-11-29T04:00:00Z'))).toBe(30 * 60 * 1000)
    })
})
