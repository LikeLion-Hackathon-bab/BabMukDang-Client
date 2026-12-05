import { describe, expect, it } from 'vitest'

import {
    MEAL_TIME_RANGES,
    mealTimeMap,
    mealTimeNow,
    mealTimeOf
} from '@/constants/post'

// 끼니 시간 범위(D-04·D-01). 업로드 기본 끼니와 밥약 끼니가 같은 범위를 쓴다
describe('mealTimeOf', () => {
    it.each([
        [5, 0, '아침'],
        [9, 59, '아침'],
        [10, 0, '아점'],
        [11, 29, '아점'],
        [11, 30, '점심'],
        [14, 59, '점심'],
        [15, 0, '점저'],
        [17, 0, '저녁'],
        [20, 59, '저녁'],
        [21, 0, '야식'],
        [0, 0, '야식'],
        [4, 59, '야식']
    ])('%i:%i → %s', (h, m, label) => {
        expect(mealTimeOf(h, m)).toBe(label)
    })

    it('읽을 수 없는 시각은 null', () => {
        expect(mealTimeOf(24, 0)).toBeNull()
        expect(mealTimeOf(Number.NaN)).toBeNull()
        expect(mealTimeOf(12, 60)).toBeNull()
    })

    it('범위가 하루를 빈틈없이 덮고 끼니 6개를 다 쓴다', () => {
        const labels = MEAL_TIME_RANGES.map(r => r.label)
        expect(new Set(labels)).toEqual(new Set(Object.keys(mealTimeMap)))
        for (let i = 1; i < MEAL_TIME_RANGES.length; i++)
            expect(MEAL_TIME_RANGES[i].from).toBe(MEAL_TIME_RANGES[i - 1].to)
        const first = MEAL_TIME_RANGES[0]
        const last = MEAL_TIME_RANGES[MEAL_TIME_RANGES.length - 1]
        expect(last.to - first.from).toBe(24 * 60)
    })
})

describe('mealTimeNow', () => {
    it('한국 시각으로 센다(UTC 03:00 = KST 12:00 점심)', () => {
        expect(mealTimeNow(new Date('2026-12-05T03:00:00Z'))).toBe('점심')
    })
    it('UTC 날짜가 바뀌기 전 밤(UTC 13:30 = KST 22:30)은 야식', () => {
        expect(mealTimeNow(new Date('2026-12-05T13:30:00Z'))).toBe('야식')
    })
    it('KST 07:10 아침', () => {
        expect(mealTimeNow(new Date('2026-12-04T22:10:00Z'))).toBe('아침')
    })
})
