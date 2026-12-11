import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    within
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'

const getMealSuggestion = vi.fn()
const putMealSuggestion = vi.fn()
const putMealExtras = vi.fn()
vi.mock('@/apis/mealSuggestion', () => ({
    MEAL_EXTRAS_MAX: 5,
    putMealExtras: (id: number, codes: string[], revision?: number | null) =>
        putMealExtras(id, codes, revision),
    getMealSuggestion: (id: number) => getMealSuggestion(id),
    putMealSuggestion: (
        id: number,
        code: string | null,
        revision?: number | null,
        customName?: string
    ) =>
        customName === undefined
            ? putMealSuggestion(id, code, revision)
            : putMealSuggestion(id, code, revision, customName)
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
            },
            ...[
                ['02011027', '자장면'],
                ['04017001', '된장찌개'],
                ['04011001', '김치찌개'],
                ['10014001', '탕수육'],
                ['00000000', '식별불가']
            ].map(([id, name]) => ({
                id,
                name,
                aspectRatio: 1,
                placeholder: {
                    blurhash: '',
                    thumbhashDataURL: 'data:image/png;base64,AA=='
                },
                images: { src: `/menu/p/${id}.webp`, avifSrcset: '' }
            }))
        ])
}))

import {
    MEAL_SUGGESTION_CONFLICT_COPY,
    MEAL_SUGGESTION_DONE_MS,
    MEAL_SUGGESTION_ERROR_COPY,
    MEAL_SUGGESTION_HIDDEN_COPY,
    MEAL_SUGGESTION_POLL_MAX,
    MEAL_SUGGESTION_POLL_MS,
    MEAL_SUGGESTION_RETRY_MS,
    MEAL_SUGGESTION_STALE_COPY,
    MealSuggestionCard
} from './MealSuggestionCard'
import {
    MEAL_EXTRAS_ERROR_COPY,
    MEAL_EXTRAS_FULL_COPY,
    MEAL_EXTRAS_SAME_AS_MAIN_COPY,
    MEAL_EXTRAS_SAVING_COPY,
    MEAL_EXTRAS_STALE_COPY
} from './MealExtrasSection'

const candidates = [
    { code: '01014004', label: '비빔밥', confidence: 0.61 },
    { code: '01015002', label: '김치찌개', confidence: 0.22 },
    { code: '01016001', label: '냉면', confidence: 0.1 }
]
const pending = (current: { code: string; label: string } | null = null) => ({
    status: 'PENDING' as const,
    analysis: 'SUCCEEDED' as const,
    revision: 0,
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
    return { ...view, onError, cache }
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
    it('204(인식 기록 없음)면 처음엔 그리지 않고, 3초 뒤 한 번만 다시 묻고 "메뉴 고르기" 한 줄을 보인다', async () => {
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
        expect(
            screen.getByRole('region', {
                name: '이 글의 메뉴를 아직 기록하지 않았어요'
            })
        ).toBeTruthy()
        expect(screen.getByRole('button', { name: '메뉴 고르기' })).toBeTruthy()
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

    it('CONFIRMED면 기록한 메뉴 한 줄과 "바꾸기", DISMISSED면 "메뉴 고르기"', async () => {
        getMealSuggestion.mockResolvedValue({
            ...pending({ code: '02011027', label: '자장면' }),
            status: 'CONFIRMED'
        })
        draw()
        await flush()
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 자장면' })
        ).toBeTruthy()
        expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual([
            '바꾸기'
        ])

        cleanup()
        getMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'DISMISSED'
        })
        draw()
        await flush()
        expect(
            screen.getByRole('region', { name: '메뉴를 기록하지 않았어요' })
        ).toBeTruthy()
        expect(screen.getByRole('button', { name: '메뉴 고르기' })).toBeTruthy()
    })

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
            ['찾는 메뉴가 없어요', null],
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

    it('칩을 누르면 그 code와 revision으로 PUT하고, 결과 문구 뒤 한 줄 요약으로 바뀐다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '01016001', label: '냉면' }),
            status: 'CONFIRMED',
            revision: 1
        })
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '냉면' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '01016001', 0)
        expect(screen.getByRole('status').textContent).toBe(
            '냉면으로 기록했어요'
        )
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS))
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 냉면' })
        ).toBeTruthy()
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
        expect(putMealSuggestion).toHaveBeenCalledWith(7, null, 0)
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

    it('400(받지 않는 메뉴)이면 다시 받고 전용 문구를 넘긴다', async () => {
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
                data: {
                    code: 'INVALID_MEAL_CANDIDATE',
                    message: '고를 수 없는 메뉴입니다.'
                }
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

    it('후보에 없으면 "찾는 메뉴가 없어요"로 메뉴 이름을 찾아 고른다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '02011027', label: '자장면' }),
            status: 'CONFIRMED',
            revision: 1
        })
        draw()
        await flush()
        fireEvent.click(
            screen.getByRole('button', { name: '찾는 메뉴가 없어요' })
        )
        await flush()
        const input = screen.getByLabelText('메뉴 이름으로 찾기')
        expect(document.activeElement).toBe(input)
        fireEvent.change(input, { target: { value: 'ㅈㅈㅁ' } })
        await flush()
        const found = screen.getByRole('list', { name: '찾은 메뉴' })
        expect(found.textContent).toBe('자장면')
        fireEvent.click(screen.getByRole('button', { name: '자장면' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '02011027', 0)
        expect(screen.getByRole('status').textContent).toBe(
            '자장면으로 기록했어요'
        )
    })

    it('찾는 결과가 없으면 안내하고 식별불가 같은 코드는 보이지 않는다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        draw()
        await flush()
        fireEvent.click(
            screen.getByRole('button', { name: '찾는 메뉴가 없어요' })
        )
        await flush()
        const input = screen.getByLabelText('메뉴 이름으로 찾기')
        fireEvent.change(input, { target: { value: '식별' } })
        await flush()
        expect(
            screen.getByText(/찾는 메뉴가 없어요\. 적은 이름 그대로/)
        ).toBeTruthy()
        expect(screen.queryByRole('list', { name: '찾은 메뉴' })).toBeNull()
    })

    it('목록에 없으면 적은 이름 그대로 기록한다(#454)', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'CONFIRMED',
            current: { code: 'U0123456789abcd', label: '시나몬 와플' }
        })
        draw()
        await flush()
        fireEvent.click(
            screen.getByRole('button', { name: '찾는 메뉴가 없어요' })
        )
        await flush()
        fireEvent.change(screen.getByLabelText('메뉴 이름으로 찾기'), {
            target: { value: '  시나몬   와플 ' }
        })
        await flush()
        fireEvent.click(
            screen.getByRole('button', {
                name: '‘시나몬 와플’ 그대로 기록하기'
            })
        )
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(
            7,
            null,
            0,
            '시나몬 와플'
        )
        expect(screen.getByRole('status').textContent).toContain('시나몬 와플')
    })

    it('직접 적기를 모르는 예전 서버가 DISMISSED로 답하면 기록된 것처럼 보이지 않는다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'DISMISSED'
        })
        const { onError } = draw()
        await flush()
        fireEvent.click(
            screen.getByRole('button', { name: '찾는 메뉴가 없어요' })
        )
        await flush()
        fireEvent.change(screen.getByLabelText('메뉴 이름으로 찾기'), {
            target: { value: '시나몬 와플' }
        })
        await flush()
        fireEvent.click(
            screen.getByRole('button', {
                name: '‘시나몬 와플’ 그대로 기록하기'
            })
        )
        await flush()
        expect(onError).toHaveBeenCalled()
        expect(screen.queryByText(/기록했어요/)).toBeNull()
    })

    it('인식 중이면 "찾고 있어요"를 보이고 2초마다 다시 묻다가 끝나면 후보를 보인다', async () => {
        getMealSuggestion
            .mockResolvedValueOnce({
                ...pending(),
                analysis: 'PENDING',
                candidates: []
            })
            .mockResolvedValueOnce({
                ...pending(),
                analysis: 'PROCESSING',
                candidates: []
            })
            .mockResolvedValue(pending())
        draw()
        await flush()
        const card = screen.getByRole('region', {
            name: '사진에서 메뉴를 찾고 있어요'
        })
        expect(card.getAttribute('aria-busy')).toBe('true')
        expect(screen.queryByRole('button', { name: '다 아니에요' })).toBeNull()
        expect(screen.getByRole('button', { name: '직접 고르기' })).toBeTruthy()

        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS))
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS))
        expect(getMealSuggestion).toHaveBeenCalledTimes(3)
        expect(
            screen.getByRole('region', { name: '어떤 메뉴인가요?' })
        ).toBeTruthy()
        await act(() =>
            vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS * 5)
        )
        expect(getMealSuggestion).toHaveBeenCalledTimes(3)
    })

    it('인식 중 받아 오던 응답이 저장 뒤에 와도 고른 결과를 덮지 않는다', async () => {
        const analyzing = { ...pending(), analysis: 'PENDING', candidates: [] }
        let lateReply: (v: unknown) => void = () => {}
        getMealSuggestion
            .mockResolvedValueOnce(analyzing)
            .mockImplementationOnce(
                () => new Promise(resolve => (lateReply = resolve))
            )
            .mockResolvedValue({
                ...pending({ code: '02011027', label: '자장면' }),
                status: 'CONFIRMED',
                revision: 1
            })
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '02011027', label: '자장면' }),
            status: 'CONFIRMED',
            revision: 1
        })
        const { cache } = draw()
        await flush()
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS))
        expect(getMealSuggestion).toHaveBeenCalledTimes(2) // 두 번째 응답은 아직 안 옴
        fireEvent.click(screen.getByRole('button', { name: '직접 고르기' }))
        await flush()
        fireEvent.change(screen.getByLabelText('메뉴 이름으로 찾기'), {
            target: { value: 'ㅈㅈㅁ' }
        })
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '자장면' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '02011027', 0)
        await act(async () => lateReply(analyzing))
        await flush()
        expect(
            cache.getQueryData<{ status: string }>(['mealSuggestion', 7])
                ?.status
        ).toBe('CONFIRMED')
        expect(
            screen.queryByRole('region', {
                name: '사진에서 메뉴를 찾고 있어요'
            })
        ).toBeNull()
        expect(screen.getByRole('status').textContent).toBe(
            '자장면으로 기록했어요'
        )
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS))
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 자장면' })
        ).toBeTruthy()
    })

    it('인식이 너무 오래 걸리면 그만 묻고 찾기 칸을 연다', async () => {
        getMealSuggestion.mockResolvedValue({
            ...pending(),
            analysis: 'PROCESSING',
            candidates: []
        })
        draw()
        await flush()
        for (let i = 0; i < MEAL_SUGGESTION_POLL_MAX + 3; i++)
            await act(() =>
                vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS)
            )
        expect(getMealSuggestion).toHaveBeenCalledTimes(
            MEAL_SUGGESTION_POLL_MAX + 1
        )
        expect(
            screen.getByRole('region', { name: '메뉴 찾기가 오래 걸려요' })
        ).toBeTruthy()
        expect(screen.getByLabelText('메뉴 이름으로 찾기')).toBeTruthy()
    })

    it.each([
        ['SUCCEEDED', '어떤 메뉴인가요?'],
        ['FAILED', '사진을 확인하지 못했어요']
    ] as const)(
        '인식이 %s인데 후보가 없으면 바로 찾기 칸과 "기록하지 않을게요"',
        async (analysis, title) => {
            getMealSuggestion.mockResolvedValue({
                ...pending(),
                analysis,
                candidates: []
            })
            draw()
            await flush()
            expect(screen.getByRole('region', { name: title })).toBeTruthy()
            expect(screen.getByLabelText('메뉴 이름으로 찾기')).toBeTruthy()
            expect(
                screen.getByRole('button', { name: '기록하지 않을게요' })
            ).toBeTruthy()
            // 메뉴가 정해지지 않으면 챌린지·보상에 들어가지 않는다고 알린다(E-04)
            expect(
                screen.getByText(/메뉴를 골라야 챌린지에 들어가요/)
            ).toBeTruthy()
        }
    )

    it('고른 뒤 "바꾸기"로 다시 펼치고 "닫기"로 접는다', async () => {
        getMealSuggestion.mockResolvedValue({
            ...pending({ code: '02011027', label: '자장면' }),
            status: 'CONFIRMED',
            revision: 2
        })
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '01014004', label: '비빔밥' }),
            status: 'CONFIRMED',
            revision: 3
        })
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '바꾸기' }))
        await flush()
        expect(
            screen.getByRole('region', {
                name: '자장면으로 기록했어요. 맞나요?'
            })
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '닫기' }))
        await flush()
        expect(screen.getByRole('button', { name: '바꾸기' })).toBeTruthy()

        fireEvent.click(screen.getByRole('button', { name: '바꾸기' }))
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '01014004', 2)
    })

    it('기록 없는 글도 "메뉴 고르기"로 직접 고른다(revision 없이)', async () => {
        getMealSuggestion.mockResolvedValue(null)
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '04017001', label: '된장찌개' }),
            status: 'CONFIRMED',
            analysis: 'SKIPPED',
            revision: 1,
            candidates: []
        })
        draw()
        await flush()
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_RETRY_MS))
        fireEvent.click(screen.getByRole('button', { name: '메뉴 고르기' }))
        await flush()
        fireEvent.change(screen.getByLabelText('메뉴 이름으로 찾기'), {
            target: { value: '된장' }
        })
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '된장찌개' }))
        await flush()
        expect(putMealSuggestion).toHaveBeenCalledWith(7, '04017001', undefined)
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS))
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 된장찌개' })
        ).toBeTruthy()
    })

    it('409(다른 기기에서 먼저 바꿈)이면 다시 받고 전용 문구를 넘긴다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockRejectedValue(
            new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, null, {
                status: 409,
                data: {
                    code: 'MEAL_SUGGESTION_CONFLICT',
                    message: '다른 곳에서 먼저 메뉴를 바꿨습니다.'
                }
            } as AxiosResponse)
        )
        const { onError } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '냉면' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_CONFLICT_COPY)
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)
    })

    it('보는 사이 숨겨진 글(404 ARTICLE_HIDDEN)이면 숨김 문구를 넘기고 글을 다시 받는다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockRejectedValue(
            new AxiosError('Not Found', 'ERR_BAD_REQUEST', undefined, null, {
                status: 404,
                data: {
                    code: 'ARTICLE_HIDDEN',
                    message: '운영정책에 따라 숨겨진 글입니다.'
                }
            } as AxiosResponse)
        )
        const { onError, cache } = draw()
        const invalidate = vi.spyOn(cache, 'invalidateQueries')
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '냉면' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_HIDDEN_COPY)
        expect(onError).not.toHaveBeenCalledWith(MEAL_SUGGESTION_ERROR_COPY)
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['article', 7] })
    })

    it('다시 받다 실패해도 카드를 지우지 않는다', async () => {
        getMealSuggestion
            .mockResolvedValueOnce({
                ...pending(),
                analysis: 'PROCESSING',
                candidates: []
            })
            .mockRejectedValue(new Error('network'))
        draw()
        await flush()
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS))
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)
        expect(
            screen.getByRole('region', { name: '사진에서 메뉴를 찾고 있어요' })
        ).toBeTruthy()
    })

    it('오래 걸려 그만 물으면 "기록하지 않을게요"도 누를 수 있다', async () => {
        getMealSuggestion.mockResolvedValue({
            ...pending(),
            analysis: 'PENDING',
            candidates: []
        })
        draw()
        await flush()
        for (let i = 0; i < MEAL_SUGGESTION_POLL_MAX + 1; i++)
            await act(() =>
                vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_POLL_MS)
            )
        expect(
            screen.getByRole('button', { name: '기록하지 않을게요' })
        ).toBeTruthy()
    })

    it('결과 문구가 사라지면 한 줄 요약의 버튼으로 초점을 옮긴다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockResolvedValue({
            ...pending({ code: '01014004', label: '비빔밥' }),
            status: 'CONFIRMED',
            revision: 1
        })
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '비빔밥' }))
        await flush()
        await act(() => vi.advanceTimersByTimeAsync(MEAL_SUGGESTION_DONE_MS))
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: '바꾸기' })
        )
    })

    it('찾기 결과 개수만 상태로 알리고 저장 중에도 입력 칸은 쓸 수 있다', async () => {
        getMealSuggestion.mockResolvedValue(pending())
        putMealSuggestion.mockReturnValue(new Promise(() => {}))
        draw()
        await flush()
        fireEvent.click(
            screen.getByRole('button', { name: '찾는 메뉴가 없어요' })
        )
        await flush()
        const input = screen.getByLabelText('메뉴 이름으로 찾기')
        fireEvent.change(input, { target: { value: '찌개' } })
        await flush()
        const status = screen.getByRole('status')
        expect(status.textContent).toBe('메뉴 2개를 찾았어요.')
        expect(input.getAttribute('aria-describedby')).toBe(status.id)
        fireEvent.click(screen.getByRole('button', { name: '된장찌개' }))
        await flush()
        expect((input as HTMLInputElement).disabled).toBe(false)
        const found = screen.getByRole('list', { name: '찾은 메뉴' })
        expect(
            (
                within(found).getByRole('button', {
                    name: '김치찌개'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
    })
})

// 같이 먹은 메뉴(C-MX1). 대표가 정해진 글에서 새 서버가 extras·extraCandidates 를 줄 때만 보인다
describe('MealSuggestionCard 같이 먹은 메뉴', () => {
    const main = { code: '02011027', label: '자장면' }
    const confirmed = (
        extras: { code: string; label: string; kind: 'MAIN' | 'SIDE' }[],
        extraCandidates = [
            {
                code: '12011008',
                label: '단무지',
                confidence: 0.41,
                kind: 'SIDE' as const
            },
            {
                code: '06012001',
                label: '군만두',
                confidence: 0.3,
                kind: 'MAIN' as const
            }
        ]
    ) => ({
        ...pending(main),
        status: 'CONFIRMED' as const,
        revision: 2,
        extras,
        extraCandidates
    })
    const tangsu = { code: '10014001', label: '탕수육', kind: 'MAIN' as const }
    const extrasGroup = () =>
        screen.getByRole('group', { name: '같이 먹은 메뉴도 있나요?' })
    const chipStates = () =>
        within(screen.getByRole('list', { name: '같이 먹은 메뉴' }))
            .getAllByRole('button')
            .map(b => [b.textContent, b.getAttribute('aria-pressed')])
    const conflict = (status: number) =>
        new AxiosError('x', 'ERR_BAD_REQUEST', undefined, null, {
            status,
            data: { code: 'X', message: '' }
        } as AxiosResponse)

    it('예전 서버(필드 없음)와 대표가 없는 글에서는 영역을 숨긴다', async () => {
        getMealSuggestion.mockResolvedValue({
            ...pending(main),
            status: 'CONFIRMED'
        })
        draw()
        await flush()
        expect(screen.queryByRole('group')).toBeNull()

        cleanup()
        getMealSuggestion.mockResolvedValue({
            ...pending(),
            status: 'DISMISSED',
            extras: [],
            extraCandidates: []
        })
        draw()
        await flush()
        expect(screen.queryByRole('group')).toBeNull()
    })

    it('저장된 메뉴는 눌린 칩, 후보는 안 눌린 칩, 요약에 "외 N개"', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([tangsu]))
        draw()
        await flush()
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 자장면 외 1개' })
        ).toBeTruthy()
        expect(extrasGroup()).toBeTruthy()
        // 칩 자리는 사진 후보 순서 → 찾아서 더한 메뉴 순서로 고정한다
        expect(chipStates()).toEqual([
            ['단무지', 'false'],
            ['군만두', 'false'],
            ['탕수육', 'true']
        ])
        expect(screen.getByRole('button', { name: '메뉴 더하기' })).toBeTruthy()
    })

    it('자동 저장된 대표("맞나요?")에서도 같이 먹은 메뉴 칩을 보인다', async () => {
        getMealSuggestion.mockResolvedValue({
            ...confirmed([]),
            status: 'PENDING' as const
        })
        draw()
        await flush()
        expect(
            screen.getByRole('heading', {
                name: '자장면으로 기록했어요. 맞나요?'
            })
        ).toBeTruthy()
        expect(extrasGroup()).toBeTruthy()
        expect(chipStates()).toEqual([
            ['단무지', 'false'],
            ['군만두', 'false']
        ])
    })

    it('후보 칩을 누르면 목록 전체와 revision으로 PUT하고, 저장 중에는 눌린 채 잠근다', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([tangsu]))
        let resolve: (v: unknown) => void = () => {}
        putMealExtras.mockReturnValue(new Promise(r => (resolve = r)))
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '단무지' }))
        await flush()
        expect(putMealExtras).toHaveBeenCalledWith(
            7,
            ['10014001', '12011008'],
            2
        )
        const chip = screen.getByRole('button', { name: '단무지' })
        expect(chip.getAttribute('aria-pressed')).toBe('true')
        // 저장 중에도 disabled 를 주지 않아 키보드 초점이 칩에 남는다
        expect((chip as HTMLButtonElement).disabled).toBe(false)
        expect(chip.getAttribute('aria-disabled')).toBe('true')
        expect(within(extrasGroup()).getByRole('status').textContent).toBe(
            MEAL_EXTRAS_SAVING_COPY
        )

        resolve(
            confirmed([
                tangsu,
                { code: '12011008', label: '단무지', kind: 'SIDE' }
            ])
        )
        await flush()
        expect(within(extrasGroup()).getByRole('status').textContent).toBe(
            '단무지를 더했어요'
        )
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 자장면 외 2개' })
        ).toBeTruthy()
    })

    it('눌린 칩을 다시 누르면 빼고 저장한다', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([tangsu]))
        putMealExtras.mockResolvedValue(confirmed([]))
        draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '탕수육' }))
        await flush()
        expect(putMealExtras).toHaveBeenCalledWith(7, [], 2)
        expect(within(extrasGroup()).getByRole('status').textContent).toBe(
            '탕수육을 뺐어요'
        )
        expect(
            screen.getByRole('region', { name: '기록한 메뉴: 자장면' })
        ).toBeTruthy()
    })

    it('5개를 다 고르면 안 눌린 칩과 "메뉴 더하기"를 잠그고 안내한다', async () => {
        const five = [
            '10014001',
            '20000001',
            '20000002',
            '20000003',
            '20000004'
        ]
        getMealSuggestion.mockResolvedValue(
            confirmed(
                five.map((code, i) => ({
                    code,
                    label: `메뉴${i}`,
                    kind: 'SIDE' as const
                }))
            )
        )
        draw()
        await flush()
        expect(screen.getByText(MEAL_EXTRAS_FULL_COPY)).toBeTruthy()
        expect(
            (
                screen.getByRole('button', {
                    name: '단무지'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
        expect(
            (screen.getByRole('button', { name: '메뉴0' }) as HTMLButtonElement)
                .disabled
        ).toBe(false)
        expect(
            (
                screen.getByRole('button', {
                    name: '메뉴 더하기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
    })

    it('"메뉴 더하기"로 찾아 더한다. 직접 적기 버튼은 없고, 대표와 같은 메뉴는 막는다', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([], []))
        putMealExtras.mockResolvedValue(confirmed([tangsu], []))
        const { onError } = draw()
        await flush()
        expect(
            screen.queryByRole('list', { name: '같이 먹은 메뉴' })
        ).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '메뉴 더하기' }))
        await flush()
        const input = screen.getByLabelText('같이 먹은 메뉴 찾기')
        expect(document.activeElement).toBe(input)

        fireEvent.change(input, { target: { value: '자장' } })
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '자장면' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_EXTRAS_SAME_AS_MAIN_COPY)
        expect(putMealExtras).not.toHaveBeenCalled()

        fireEvent.change(input, { target: { value: '없는메뉴' } })
        await flush()
        expect(
            screen.queryByRole('button', { name: /그대로 기록하기/ })
        ).toBeNull()

        fireEvent.change(input, { target: { value: '탕수' } })
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '탕수육' }))
        await flush()
        expect(putMealExtras).toHaveBeenCalledWith(7, ['10014001'], 2)
        expect(screen.queryByLabelText('같이 먹은 메뉴 찾기')).toBeNull()
        expect(document.activeElement).toBe(
            screen.getByRole('button', { name: '메뉴 더하기' })
        )
        expect(chipStates()).toEqual([['탕수육', 'true']])
    })

    it('409면 다시 받고 대표 고르기와 같은 문구, 400은 전용 문구', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([]))
        putMealExtras.mockRejectedValueOnce(conflict(409))
        const { onError } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '단무지' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_CONFLICT_COPY)
        expect(getMealSuggestion).toHaveBeenCalledTimes(2)

        putMealExtras.mockRejectedValueOnce(conflict(400))
        fireEvent.click(screen.getByRole('button', { name: '단무지' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_EXTRAS_STALE_COPY)
        expect(getMealSuggestion).toHaveBeenCalledTimes(3)
    })

    it('그 밖의 실패면 오류 문구를 넘기고 칩을 저장된 상태로 되돌린다', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([]))
        putMealExtras.mockRejectedValue(new Error('500'))
        const { onError } = draw()
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '단무지' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_EXTRAS_ERROR_COPY)
        expect(
            screen
                .getByRole('button', { name: '단무지' })
                .getAttribute('aria-pressed')
        ).toBe('false')
        expect(within(extrasGroup()).getByRole('status').textContent).toBe('')
    })

    it('글이 숨겨졌으면(ARTICLE_HIDDEN) 숨김 문구를 넘기고 글을 다시 받는다', async () => {
        getMealSuggestion.mockResolvedValue(confirmed([]))
        putMealExtras.mockRejectedValue(
            new AxiosError('x', 'ERR_BAD_REQUEST', undefined, null, {
                status: 404,
                data: { code: 'ARTICLE_HIDDEN', message: '' }
            } as AxiosResponse)
        )
        const { onError, cache } = draw()
        const invalidate = vi.spyOn(cache, 'invalidateQueries')
        await flush()
        fireEvent.click(screen.getByRole('button', { name: '군만두' }))
        await flush()
        expect(onError).toHaveBeenCalledWith(MEAL_SUGGESTION_HIDDEN_COPY)
        expect(invalidate).toHaveBeenCalledWith({ queryKey: ['article', 7] })
    })
})
