import { describe, expect, it } from 'vitest'
import { toBobHistoryCells } from './bobHistory'
import { ArticleSummaryResponse } from '@/apis/dto'

const a = (
    id: number,
    mealDate: string,
    mealTime: unknown,
    createdAt = `${mealDate}T12:00:00`
) =>
    ({
        articleId: id,
        mealDate,
        mealTime,
        createdAt,
        imageUrl: ''
    }) as unknown as ArticleSummaryResponse

describe('지난 밥 인증 칸 배지 (C-BH1)', () => {
    it('날짜가 바뀌는 첫 칸에만 날짜, 모든 칸에 끼니', () => {
        const cells = toBobHistoryCells([
            a(1, '2026-11-30', '18:00:00'),
            a(2, '2026-11-30', '12:00:00'),
            a(3, '2026-11-29', '09:00:00')
        ])
        expect(cells.map(c => [c.dateText, c.meal])).toEqual([
            ['11/30', '저녁'],
            [null, '점심'],
            ['11/29', '아침']
        ])
        expect(cells[1].label).toBe('11월 30일 점심 밥 인증')
    })
    it('자정 넘어 올린 야식은 먹은 날로 묶는다', () => {
        const cells = toBobHistoryCells([
            a(1, '2026-11-29', '20:00:00', '2026-11-30T00:30:00')
        ])
        expect(cells[0].dateText).toBe('11/29')
        expect(cells[0].meal).toBe('야식')
    })
    it('날짜는 앞자리 0 없이(시안 8/14)', () => {
        expect(
            toBobHistoryCells([a(1, '2026-08-04', '12:00:00')])[0].dateText
        ).toBe('8/4')
    })
    it('선택지에 없는 시각·옛 객체 형식', () => {
        const cells = toBobHistoryCells([
            a(1, '2026-11-30', '12:30:00'),
            a(2, '2026-11-30', { hour: 11, minute: 0 })
        ])
        expect(cells[0].meal).toBeNull()
        expect(cells[0].label).toBe('11월 30일 밥 인증')
        expect(cells[1].meal).toBe('아점')
    })
    it('mealDate가 비면 올린 날로', () => {
        const cells = toBobHistoryCells([
            a(1, '', '09:00:00', '2026-11-28T09:10:00')
        ])
        expect(cells[0].dateText).toBe('11/28')
    })
})
