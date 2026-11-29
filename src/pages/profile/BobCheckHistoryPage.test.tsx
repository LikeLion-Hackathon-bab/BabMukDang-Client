import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

function invalidPeriod() {
    const headers = new AxiosHeaders()
    return new AxiosError('x', '400', { headers }, null, {
        status: 400,
        statusText: '',
        headers: {},
        config: { headers },
        data: { code: 'INVALID_PERIOD' }
    })
}

const getMyArticles = vi.hoisted(() => vi.fn())
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis', () => ({ getMyArticles }))
vi.mock('@/assets/icons', () => ({ EmptyViewIcon: () => null }))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { BobCheckHistoryPage } from './BobCheckHistoryPage'

const page = (content: unknown[]) => ({ data: { content } })
const article = {
    articleId: 1,
    authorId: 9,
    authorUsername: '민지',
    imageUrl: 'https://cdn.test/a.jpg',
    mealDate: '2026-11-20',
    mealTime: '12:00',
    restaurantName: '식당',
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    createdAt: '2026-11-20T12:30:00',
    expiresAt: '2026-11-21T12:30:00'
}

function renderPage(path = '/bob-check-history') {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    return render(
        <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route
                        path="/bob-check-history"
                        element={<BobCheckHistoryPage />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

const lastCall = () => getMyArticles.mock.lastCall?.[0]

describe('지난 밥 인증 내역 탭·기간(C-STAT1)', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-11-29T03:00:00Z'))
        getMyArticles.mockResolvedValue(page([]))
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('처음에는 내가 올린 글 전체를 부르고, 기존 빈 상태 문구를 그대로 쓴다', async () => {
        renderPage()
        expect(
            await screen.findByText('아직 밥 인증 내역이 없어요')
        ).toBeTruthy()
        expect(screen.getByText('홈에서 먹은 밥을 올려 보세요.')).toBeTruthy()
        expect(lastCall()).toEqual({
            type: 'written',
            from: undefined,
            to: undefined
        })
        expect(
            screen
                .getByRole('tab', { name: '내가 올린 글' })
                .getAttribute('aria-selected')
        ).toBe('true')
        expect(
            screen.getByRole('tabpanel', { name: '내가 올린 글' })
        ).toBeTruthy()
    })

    it('화살표로 태그된 글 탭으로 옮기면 type=tagged 로 부르고 작성자를 사진 설명에 넣는다', async () => {
        getMyArticles.mockImplementation(async (q: { type: string }) =>
            page(q.type === 'tagged' ? [article] : [])
        )
        renderPage()
        await screen.findByText('아직 밥 인증 내역이 없어요')
        fireEvent.keyDown(
            screen.getByRole('tablist', { name: '밥 인증 내역 종류' }),
            { key: 'ArrowRight' }
        )
        expect(
            await screen.findByAltText('11/20 민지님의 밥 인증 사진')
        ).toBeTruthy()
        expect(lastCall()).toMatchObject({ type: 'tagged' })
        expect(document.activeElement).toBe(
            screen.getByRole('tab', { name: '태그된 글' })
        )
    })

    it('기간 칩은 from·to 를 넘기고, 그 기간이 비면 기간 빈 문구를 보인다', async () => {
        renderPage('/bob-check-history?type=tagged')
        await screen.findByText('아직 태그된 밥 인증이 없어요')
        fireEvent.click(screen.getByRole('tab', { name: '최근 7일' }))
        await waitFor(() =>
            expect(lastCall()).toEqual({
                type: 'tagged',
                from: '2026-11-23',
                to: '2026-11-29'
            })
        )
        expect(
            await screen.findByText('이 기간에는 기록이 없어요')
        ).toBeTruthy()
    })

    it('직접 선택이 틀리면 요청하지 않는다', async () => {
        renderPage()
        await screen.findByText('아직 밥 인증 내역이 없어요')
        fireEvent.click(screen.getByRole('tab', { name: '직접 선택' }))
        await waitFor(() =>
            expect(lastCall()).toMatchObject({ to: '2026-11-29' })
        )
        const calls = getMyArticles.mock.calls.length
        fireEvent.change(screen.getByLabelText('종료일'), {
            target: { value: '2026-12-01' }
        })
        expect(screen.getByRole('alert').textContent).toBe(
            '오늘 이후 날짜는 고를 수 없어요.'
        )
        expect(getMyArticles.mock.calls.length).toBe(calls)
    })

    it('불러오지 못하면 기존 오류 문구로 다시 불러온다', async () => {
        getMyArticles.mockRejectedValueOnce(new Error('x'))
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', {
                name: '밥 인증 내역을 불러오지 못했어요. 다시 불러오기'
            })
        )
        expect(
            await screen.findByText('아직 밥 인증 내역이 없어요')
        ).toBeTruthy()
    })

    it('날짜 배지와 묶음은 식사한 날(mealDate) 기준이다', async () => {
        getMyArticles.mockResolvedValue(
            page([
                // 18일에 먹고 20일에 올림
                { ...article, articleId: 1, mealDate: '2026-11-18' },
                {
                    ...article,
                    articleId: 2,
                    mealDate: '2026-11-18',
                    createdAt: '2026-11-21T09:00:00'
                },
                { ...article, articleId: 3, mealDate: '2026-11-17' }
            ])
        )
        renderPage()
        expect(
            await screen.findAllByAltText('11/18 밥 인증 사진')
        ).toHaveLength(2)
        expect(screen.getAllByText('11/18')).toHaveLength(1)
        expect(screen.getByText('11/17')).toBeTruthy()
        expect(screen.queryByText('11/20')).toBeNull()
        expect(screen.queryByText('11/21')).toBeNull()
    })

    it('탭과 패널이 id 로 이어진다', async () => {
        renderPage('/bob-check-history?type=tagged')
        const panel = await screen.findByRole('tabpanel', { name: '태그된 글' })
        const tab = screen.getByRole('tab', { name: '태그된 글' })
        expect(tab.getAttribute('aria-controls')).toBe(panel.id)
        expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
    })

    it('서버가 기간을 거절하면(400 INVALID_PERIOD) 기간을 다시 고르라고 한다', async () => {
        getMyArticles.mockRejectedValue(invalidPeriod())
        renderPage('/bob-check-history?period=7d')
        expect((await screen.findByRole('alert')).textContent).toContain(
            '기간을 다시 골라 주세요'
        )
        expect(screen.queryByText(/불러오지 못했어요/)).toBeNull()
    })
})
