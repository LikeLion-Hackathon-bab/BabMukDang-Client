// E2E-10 회귀: 지난 추천 기록(날짜·첫 메뉴·고른 메뉴, 더 보기, 실패 시 다시 시도).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setTitle: () => {},
        showCenterElement: () => {},
        resetHeader: () => {}
    })
}))
// 시험 설정에는 svgr 이 없어 그림 컴포넌트를 빈 svg 로 바꾼다(빈 화면 EmptyState 그림)
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [key, () => <svg />])
    )
})
const getHistory = vi.hoisted(() => vi.fn())
vi.mock('@/apis/recommendation', () => ({
    getMyRecommendationHistory: (page: number, size: number) =>
        getHistory(page, size)
}))

import { RecommendHistoryPage } from './RecommendHistoryPage'

const row = (id: number, over: Record<string, unknown> = {}) => ({
    recommendationId: id,
    createdAt: '2026-11-29T12:05:00',
    recentMode: 'EXCLUDE',
    topLabel: '김치찌개',
    itemCount: 5,
    selected: null,
    rating: null,
    ...over
})

function setup() {
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } }
                })
            }>
            <MemoryRouter>
                <RecommendHistoryPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
}
afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('지난 추천', () => {
    it('날짜·첫 메뉴·고른 메뉴를 보이고 더 보기로 다음 쪽을 받는다', async () => {
        getHistory
            .mockResolvedValueOnce({
                content: [
                    row(2, {
                        selected: { code: 'B', label: '비빔밥' },
                        rating: 'GOOD'
                    })
                ],
                number: 0,
                last: false,
                totalElements: 2
            })
            .mockResolvedValueOnce({
                content: [row(1, { topLabel: null, itemCount: 0 })],
                number: 1,
                last: true,
                totalElements: 2
            })
        setup()
        const list = await screen.findByRole('list', { name: '추천 기록' })
        expect(list.textContent).toContain('2026년 11월 29일 오후 12:05')
        expect(list.textContent).toContain('김치찌개 외 4개')
        expect(list.textContent).toContain('고른 메뉴: 비빔밥')
        expect(list.textContent).toContain('도움 됐어요')
        fireEvent.click(screen.getByRole('button', { name: '더 보기' }))
        expect(await screen.findByText('추천할 메뉴가 없었어요')).toBeTruthy()
        expect(getHistory).toHaveBeenLastCalledWith(1, 20)
        expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull()
    })

    it('시각에 오전/오후를 붙인다(0시는 오전 12시)', async () => {
        getHistory.mockResolvedValueOnce({
            content: [row(1, { createdAt: '2026-12-05T00:21:00' })],
            number: 0,
            last: true,
            totalElements: 1
        })
        setup()
        const list = await screen.findByRole('list', { name: '추천 기록' })
        expect(list.textContent).toContain('2026년 12월 5일 오전 12:21')
    })

    it('10분 안 연달아 같은 결과는 한 줄로 접고 받은 횟수를 보인다', async () => {
        getHistory.mockResolvedValueOnce({
            content: [
                row(14, { createdAt: '2026-12-05T00:22:40' }),
                row(13, { createdAt: '2026-12-05T00:22:10' }),
                row(12, { createdAt: '2026-12-05T00:21:05' }),
                row(11, {
                    createdAt: '2026-12-05T00:20:00',
                    topLabel: '비빔밥'
                })
            ],
            number: 0,
            last: true,
            totalElements: 4
        })
        setup()
        const list = await screen.findByRole('list', { name: '추천 기록' })
        const items = list.querySelectorAll('li')
        expect(items).toHaveLength(2)
        expect(items[0].textContent).toContain('오전 12:22 · 3번 받음')
        expect(items[0].querySelector('time')?.getAttribute('dateTime')).toBe(
            '2026-12-05T00:22:40'
        )
        expect(items[1].textContent).toContain('비빔밥 외 4개')
        expect(items[1].textContent).not.toContain('번 받음')
    })

    it('못 받으면 알리고 다시 시도한다', async () => {
        getHistory
            .mockRejectedValueOnce(new Error('500'))
            .mockResolvedValueOnce({
                content: [],
                number: 0,
                last: true,
                totalElements: 0
            })
        setup()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '추천 기록을 불러오지 못했어요'
        )
        fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
        expect((await screen.findByRole('status')).textContent).toContain(
            '아직 받은 추천이 없어요.'
        )
        // 다음 할 일은 메뉴 추천 화면으로 가는 링크
        expect(
            screen
                .getByRole('link', { name: '메뉴 추천받기' })
                .getAttribute('href')
        ).toBe('/recommend')
    })
})
