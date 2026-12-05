import { describe, expect, it } from 'vitest'

import { foldHistoryRows } from './recommendHistoryGroup'

const row = (id: number, createdAt: string, over: object = {}) => ({
    recommendationId: id,
    createdAt,
    topLabel: '전주콩나물국밥',
    itemCount: 5,
    selected: null as { code: string; label: string } | null,
    rating: null as string | null,
    ...over
})

describe('지난 추천 같은 결과 접기', () => {
    it('10분 안 연달아 같은 결과면 첫 줄(최신)로 접고 횟수를 센다', () => {
        const out = foldHistoryRows([
            row(12, '2026-12-05T00:22:40'),
            row(11, '2026-12-05T00:22:10'),
            row(10, '2026-12-05T00:21:05')
        ])
        expect(out).toHaveLength(1)
        expect(out[0].row.recommendationId).toBe(12)
        expect(out[0].count).toBe(3)
    })

    it('첫 줄에서 10분이 넘으면 새 줄로 나눈다', () => {
        const out = foldHistoryRows([
            row(3, '2026-12-05T00:30:00'),
            row(2, '2026-12-05T00:25:00'),
            row(1, '2026-12-05T00:19:59')
        ])
        expect(out.map(o => o.count)).toEqual([2, 1])
    })

    it('첫 메뉴·메뉴 수·고른 메뉴·평가 중 하나라도 다르면 접지 않는다', () => {
        const base = '2026-12-05T00:20:00'
        const out = foldHistoryRows([
            row(5, base),
            row(4, base, { topLabel: '비빔밥' }),
            row(3, base, { itemCount: 4 }),
            row(2, base, { selected: { code: 'A', label: '국밥' } }),
            row(1, base, { rating: 'GOOD' })
        ])
        expect(out).toHaveLength(5)
    })

    it('사이에 다른 결과가 끼면 앞뒤를 합치지 않는다', () => {
        const out = foldHistoryRows([
            row(3, '2026-12-05T00:22:00'),
            row(2, '2026-12-05T00:21:30', { topLabel: '우동' }),
            row(1, '2026-12-05T00:21:00')
        ])
        expect(out.map(o => o.count)).toEqual([1, 1, 1])
    })

    it('시각을 읽지 못하면 접지 않는다', () => {
        expect(
            foldHistoryRows([row(2, 'x'), row(1, 'x')]).map(o => o.count)
        ).toEqual([1, 1])
    })
})
