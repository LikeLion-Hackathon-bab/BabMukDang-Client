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

const api = vi.hoisted(() => ({ getMyStatistics: vi.fn() }))
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/statistics', () => api)
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { MyStatsPage } from './MyStatsPage'

const stats = {
    from: '2026-10-31',
    to: '2026-11-29',
    mealCount: 6,
    taggedCount: 2,
    togetherCount: 4,
    mealDays: 5,
    meetingsCompleted: 1,
    topFoods: [
        { code: 'K01', label: '김치찌개', count: 3 },
        { code: 'J02', label: '초밥', count: 1 }
    ],
    timeOfDay: { breakfast: 0, lunch: 4, dinner: 2, lateNight: 0 }
}
const empty = {
    ...stats,
    mealCount: 0,
    taggedCount: 0,
    togetherCount: 0,
    mealDays: 0,
    meetingsCompleted: 0,
    topFoods: [],
    timeOfDay: { breakfast: 0, lunch: 0, dinner: 0, lateNight: 0 }
}

function renderPage(path = '/my-stats') {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    return render(
        <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route
                        path="/my-stats"
                        element={<MyStatsPage />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

const lastCall = () => api.getMyStatistics.mock.lastCall?.[0]

describe('내 식사 통계(C-STAT1)', () => {
    beforeEach(() => {
        // 한국 2026-11-29 12시
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-11-29T03:00:00Z'))
        api.getMyStatistics.mockResolvedValue({ data: stats })
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.clearAllMocks()
    })

    it('처음에는 최근 30일(오늘 포함)로 부르고 숫자·음식·시간대를 글자로 보여 준다', async () => {
        renderPage()
        expect(await screen.findByText('6회')).toBeTruthy()
        expect(lastCall()).toEqual({ from: '2026-10-31', to: '2026-11-29' })
        expect(
            screen
                .getByRole('tab', { name: '최근 30일' })
                .getAttribute('aria-selected')
        ).toBe('true')
        for (const label of [
            '식사 인증',
            '태그된 식사',
            '함께 먹은 식사',
            '식사한 날',
            '완료한 밥약'
        ])
            expect(screen.getByText(label)).toBeTruthy()
        expect(screen.getByText('5일')).toBeTruthy()
        const foods = screen.getByRole('region', { name: '자주 먹은 음식' })
        expect(foods.textContent).toContain('김치찌개')
        expect(foods.textContent).toContain('3회')
        const times = screen.getByRole('region', { name: '식사 시간대' })
        for (const t of ['아침', '점심', '저녁', '야식'])
            expect(times.textContent).toContain(t)
        expect(document.body.textContent).not.toMatch(/칼로리|kcal|건강/)
    })

    it('기간 칩을 누르거나 화살표로 옮기면 그 기간으로 다시 부른다', async () => {
        renderPage()
        await screen.findByText('6회')
        fireEvent.click(screen.getByRole('tab', { name: '최근 7일' }))
        await waitFor(() =>
            expect(lastCall()).toEqual({
                from: '2026-11-23',
                to: '2026-11-29'
            })
        )
        fireEvent.keyDown(screen.getByRole('tablist', { name: '기간' }), {
            key: 'ArrowRight'
        })
        await waitFor(() =>
            expect(lastCall()).toEqual({
                from: '2026-10-31',
                to: '2026-11-29'
            })
        )
        expect(document.activeElement).toBe(
            screen.getByRole('tab', { name: '최근 30일' })
        )
        fireEvent.click(screen.getByRole('tab', { name: '최근 3개월' }))
        await waitFor(() =>
            expect(lastCall()).toEqual({
                from: '2026-08-30',
                to: '2026-11-29'
            })
        )
    })

    it('직접 선택이 틀리면 입력 아래에 이유를 보이고 요청하지 않는다', async () => {
        renderPage()
        await screen.findByText('6회')
        fireEvent.click(screen.getByRole('tab', { name: '직접 선택' }))
        const from = screen.getByLabelText('시작일') as HTMLInputElement
        const to = screen.getByLabelText('종료일') as HTMLInputElement
        expect(from.value).toBe('2026-10-31')
        expect(to.max).toBe('2026-11-29')
        const calls = api.getMyStatistics.mock.calls.length

        fireEvent.change(from, { target: { value: '2026-11-20' } })
        fireEvent.change(to, { target: { value: '2026-11-10' } })
        expect(screen.getByRole('alert').textContent).toBe(
            '시작일이 종료일보다 늦어요.'
        )
        expect(to.getAttribute('aria-invalid')).toBe('true')
        expect(to.getAttribute('aria-describedby')).toBe(
            screen.getByRole('alert').id
        )

        fireEvent.change(to, { target: { value: '2026-11-30' } })
        expect(screen.getByRole('alert').textContent).toBe(
            '오늘 이후 날짜는 고를 수 없어요.'
        )
        fireEvent.change(from, { target: { value: '2025-11-01' } })
        fireEvent.change(to, { target: { value: '2026-11-29' } })
        expect(screen.getByRole('alert').textContent).toBe(
            '기간은 1년까지 고를 수 있어요.'
        )
        // 틀린 동안은 하나도 보내지 않았다(20일~29일은 처음 호출과 다른 기간)
        const sent = api.getMyStatistics.mock.calls.slice(calls).map(c => c[0])
        expect(sent).toEqual([{ from: '2026-11-20', to: '2026-11-29' }])
        expect(screen.queryByText('6회')).toBeNull()

        fireEvent.change(from, { target: { value: '2026-01-01' } })
        await waitFor(() =>
            expect(lastCall()).toEqual({
                from: '2026-01-01',
                to: '2026-11-29'
            })
        )
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('기록이 없는 기간은 빈 상태 문구를 보인다', async () => {
        api.getMyStatistics.mockResolvedValue({ data: empty })
        renderPage()
        expect(
            (await screen.findByText('이 기간에는 기록이 없어요')).getAttribute(
                'role'
            )
        ).toBe('status')
        expect(screen.queryByText(/불러오지 못했어요/)).toBeNull()
    })

    it('불러오지 못하면 빈 상태와 다른 오류 문구와 다시 불러오기를 보인다', async () => {
        api.getMyStatistics.mockRejectedValueOnce(new Error('x'))
        renderPage()
        expect((await screen.findByRole('alert')).textContent).toBe(
            '통계를 불러오지 못했어요.'
        )
        const retry = screen.getByRole('button', { name: '다시 불러오기' })
        expect(screen.queryByText('이 기간에는 기록이 없어요')).toBeNull()
        fireEvent.click(retry)
        expect(await screen.findByText('6회')).toBeTruthy()
    })

    it('주소에 담긴 직접 기간으로 다시 열 수 있다', async () => {
        renderPage('/my-stats?period=custom&from=2026-11-01&to=2026-11-15')
        await screen.findByText('6회')
        expect(lastCall()).toEqual({ from: '2026-11-01', to: '2026-11-15' })
    })

    it('서버가 기간을 거절하면(400 INVALID_PERIOD) 일반 오류와 다른 안내를 보인다', async () => {
        api.getMyStatistics.mockRejectedValue(invalidPeriod())
        renderPage()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '기간을 다시 골라 주세요'
        )
        expect(
            screen.queryByRole('button', { name: '다시 불러오기' })
        ).toBeNull()
    })
})
