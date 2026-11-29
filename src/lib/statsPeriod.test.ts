import { describe, expect, it } from 'vitest'
import {
    daysInclusive,
    kstTodayIso,
    periodError,
    presetRange,
    resolvePeriod
} from './statsPeriod'

const ALL = ['all', '7d', '30d', '3m', 'custom'] as const

describe('통계 기간', () => {
    it('오늘은 한국 날짜로 정한다(UTC 15시 = 한국 다음 날 0시)', () => {
        expect(kstTodayIso(Date.parse('2026-11-28T14:59:00Z'))).toBe(
            '2026-11-28'
        )
        expect(kstTodayIso(Date.parse('2026-11-28T15:00:00Z'))).toBe(
            '2026-11-29'
        )
    })

    it('최근 7일·30일은 오늘을 포함해 센다', () => {
        expect(presetRange('7d', '2026-11-29')).toEqual({
            from: '2026-11-23',
            to: '2026-11-29'
        })
        expect(daysInclusive('2026-10-31', '2026-11-29')).toBe(30)
        expect(presetRange('30d', '2026-11-29').from).toBe('2026-10-31')
        expect(presetRange('7d', '2026-03-02').from).toBe('2026-02-24')
    })

    it('최근 3개월은 달력 기준이고 없는 날은 그달 끝날로 맞춘다', () => {
        expect(presetRange('3m', '2026-11-29').from).toBe('2026-08-30')
        expect(presetRange('3m', '2026-05-31').from).toBe('2026-03-01')
        expect(presetRange('3m', '2026-01-15').from).toBe('2025-10-16')
    })

    it('시작>끝·미래·1년 초과·빈 값·없는 날은 오류 문구를 돌려준다', () => {
        const today = '2026-11-29'
        expect(periodError('2026-11-10', '2026-11-01', today)).toBe(
            '시작일이 종료일보다 늦어요.'
        )
        expect(periodError('2026-11-01', '2026-11-30', today)).toBe(
            '오늘 이후 날짜는 고를 수 없어요.'
        )
        expect(periodError('2025-11-28', '2026-11-29', today)).toBe(
            '기간은 1년까지 고를 수 있어요.'
        )
        expect(periodError('2025-11-29', '2026-11-29', today)).toBeNull()
        expect(periodError('', '2026-11-29', today)).toContain('모두')
        expect(periodError('2026-02-30', '2026-03-01', today)).toBe(
            '날짜를 다시 확인해 주세요.'
        )
    })

    it('주소 값을 읽고, 모르는 값은 기본 기간으로 둔다', () => {
        const today = '2026-11-29'
        expect(
            resolvePeriod({ period: 'x' }, today, [...ALL], '30d').range
        ).toEqual({ from: '2026-10-31', to: today })
        expect(
            resolvePeriod({ period: 'all' }, today, [...ALL], '30d')
        ).toMatchObject({ key: 'all', range: null, error: null })
        // 통계 화면은 '전체'가 없다
        expect(
            resolvePeriod({ period: 'all' }, today, ['7d', '30d'], '30d').key
        ).toBe('30d')
        const bad = resolvePeriod(
            { period: 'custom', from: '2026-11-20', to: '2026-11-01' },
            today,
            [...ALL],
            '30d'
        )
        expect(bad.range).toBeNull()
        expect(bad.error).toBe('시작일이 종료일보다 늦어요.')
        expect(
            resolvePeriod({ period: 'custom' }, today, [...ALL], '30d').range
        ).toEqual({ from: '2026-10-31', to: today })
    })
})
