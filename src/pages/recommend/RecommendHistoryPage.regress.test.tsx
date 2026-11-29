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
        expect(list.textContent).toContain('2026년 11월 29일 12:05')
        expect(list.textContent).toContain('김치찌개 외 4개')
        expect(list.textContent).toContain('고른 메뉴: 비빔밥')
        expect(list.textContent).toContain('도움 됐어요')
        fireEvent.click(screen.getByRole('button', { name: '더 보기' }))
        expect(await screen.findByText('추천할 메뉴가 없었어요')).toBeTruthy()
        expect(getHistory).toHaveBeenLastCalledWith(1, 20)
        expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull()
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
        expect(await screen.findByText('아직 받은 추천이 없어요.')).toBeTruthy()
    })
})
