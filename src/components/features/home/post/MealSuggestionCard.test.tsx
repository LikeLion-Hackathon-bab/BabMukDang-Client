import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'

const getMealSuggestion = vi.fn()
const putMealSuggestion = vi.fn()
vi.mock('@/apis/mealSuggestion', () => ({
    getMealSuggestion: (id: number) => getMealSuggestion(id),
    putMealSuggestion: (id: number, code: string | null) =>
        putMealSuggestion(id, code)
}))
vi.mock('@/lib/menuCategories', () => ({
    loadMenuCategories: () =>
        Promise.resolve([
            {
                id: '01014004',
                name: '비빔밥',
                aspectRatio: 1,
                placeholder: {
                    blurhash: '',
                    thumbhashDataURL: 'data:image/png;base64,AA=='
                },
                images: { src: '/menu/p/01014004.webp', avifSrcset: '' }
            }
        ])
}))

import {
    MEAL_SUGGESTION_DONE_MS,
    MEAL_SUGGESTION_ERROR_COPY,
    MEAL_SUGGESTION_RETRY_MS,
    MEAL_SUGGESTION_STALE_COPY,
    MealSuggestionCard
} from './MealSuggestionCard'

const candidates = [
    { code: '01014004', label: '비빔밥', confidence: 0.61 },
    { code: '01015002', label: '김치찌개', confidence: 0.22 },
    { code: '01016001', label: '냉면', confidence: 0.1 }
]
const pending = (current: { code: string; label: string } | null = null) => ({
    status: 'PENDING' as const,
    current,
    candidates
})

function draw(onError = vi.fn()) {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    const view = render(
        <QueryClientProvider client={cache}>
            <MealSuggestionCard
                articleId={7}
                onError={onError}
            />
        </QueryClientProvider>
    )
    return { ...view, onError }
}

// 비동기 응답이 화면에 반영될 때까지 가짜 시계를 조금씩 돌린다
const flush = () => act(() => vi.advanceTimersByTimeAsync(10))

beforeEach(() => {
    vi.stubEnv('VITE_CDN_URL', 'https://cdn.test')
    vi.useFakeTimers()
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
    vi.unstubAllEnvs()
    vi.clearAllMocks()
})

describe('MealSuggestionCard', () => {
    it('204(후보 없음)면 아무것도 그리지 않고, 3초 뒤 한 번만 다시 묻는다', async () => {
        getMealSuggestion.mockResolvedValue(null)
        const { container } = draw()
        await flush()
        expect(container.innerHTML).toBe('')
        expect(getMealSuggestion).toHaveBeenCalledTimes(1)

        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_RETRY_MS))
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)

        await act(() =>
            vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_RETRY_MS * 3)
        )
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)
        expect(container.innerHTML).toBe('')
    })

    it('다시 물었을 때 PENDING이면 카드를 보인다', async () => {
        getMealSuggestion
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce(pending())
        draw()
        await flush()
        expect(screen.queryByRole('region')).toBeNull()
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_RETRY_MS))
        expect(
            screen.getByRole('region', { name: '어떤 메뉴인가요?' })
        ).toBeTruthy()
    })

    it.each(['CONFIRMED', 'DISMISSED'] as const)(
        '%s면 보이지 않는다',
        async status => {
            getMealSuggestion.mockResolvedValue({ ...pending(), status })
            const { container } = draw()
            await flush()
            expect(container.innerHTML).toBe('')
        }
    )

    it('current가 없으면 "어떤 메뉴인가요?", 칩 3개와 "다 아니에요"', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        draw()
        await flush()
        const card = screen.getByRole('region', { name: '어떤 메뉴인가요?' })
        expect(card).toBeTruthy()
        const chips = screen
            .getAllByRole('button')
            .map(b => [b.textContent, b.getAttribute('aria-pressed')])
        expect(chips).toEqual([
            ['비빔밥', 'false'],
            ['김치찌개', 'false'],
            ['냉면', 'false'],
            ['다 아니에요', 'false']
        ])
        // categories.json에 있는 메뉴는 사진을 보인다
        expect(
            card.querySelector('img[src$="/menu/p/01014004.webp"]')
        ).not.toBeNull()
    })

    it('current가 있으면 "{label}(으)로 기록했어요. 맞나요?"이고 그 칩이 눌린 상태', async () => {
        getMealSuggestion.mockResolvedValue(
            pending({ code: '01014004', label: '비빔밥' })
        )
        draw()
        await flush()
        expect(screen.getByRole('heading').textContent).toBe(
            '비빔밥으로 기록했어요. 맞나요?'
        )
        expect(
            screen
                .getByRole('button', { name: '비빔밥' })
                .getAttribute('aria-pressed')
        ).toBe('true')

        cleanup()
        getMealSuggestion.mockResolvedValue(
            pending({ code: '01015002', label: '김치찌개' })
        )
        draw()
        await flush()
        expect(screen.getByRole('heading').textContent).toBe(
            '김치찌개로 기록했어요. 맞나요?'
        )
    })

    it('칩을 누르면 그 code로 PUT하고, 결과 문구를 잠깐 보인 뒤 사라진다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'CONFIRMED'
        })
        const { container } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '냉면' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '01016001')
        expect(screen.getByRole('status').textContent).toBe(
            '냉면으로 기록했어요'
        )
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS))
        expect(container.innerHTML).toBe('')
    })

    it('"다 아니에요"는 code null로 PUT하고 "기록하지 않을게요"', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'DISMISSED'
        })
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '다 아니에요' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, null)
        expect(screen.getByRole('status').textContent).toBe('기록하지 않을게요')
    })

    it('저장에 실패하면 오류 문구를 넘기고 카드는 남긴다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockRejectedValue(new Error('500'))
        const { onError } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_ERROR_COPY)
        await act(() =>
            vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS * 2)
        )
        expect(
            screen.getByRole('region', { name: '어떤 메뉴인가요?' })
        ).toBeTruthy()
        expect(
            (
                screen.getByRole('button', {
                    name: '비빔밥'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false)
    })

    it('고르면 결과 문구로 초점을 옮긴다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'CONFIRMED'
        })
        draw()
        await flush()
        const chip = screen.getByRole('button', { name: '비빔밥' })
        chip.focus()
        fireEvent.click(chip)
        await flush()
        const status = screen.getByRole('status')
        expect(status.getAttribute('tabindex')).toBe('-1')
        expect(document.activeElement).toBe(status)
    })

    it('400(후보가 바뀜)이면 후보를 다시 받고 전용 문구를 넘긴다', async () => {
        getMealSuggestion.mockResolvedValueOnce(pending()).mockResolvedValue({
            ...pending(),
            candidates: [
                { code: '01017001', label: '짜장면', confidence: 0.7 },
                ...candidates.slice(0, 2)
            ]
        })
        putMealSuggestion.mockRejectedValue(
            new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, null, {
                status: 400,
                data: { code: 'HTTP_400', message: '후보에 없는 메뉴입니다.' }
            } as AxiosResponse)
        )
        const { onError } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '냉면' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_STALE_COPY)
        expect(onError).not.toHaveBeenCalledWith(MEAL_SUGGESTION_ERROR_COPY)
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)
        expect(screen.getByRole('button', { name: '짜장면' })).toBeTruthy()
        expect(screen.queryByRole('button', { name: '냉면' })).toBeNull()
    })
})
