// E2E-10 회귀: 추천 고르기·관심 없음·되돌리기·다시 추천·최근 메뉴 처리·실패 시 직접 찾기 길.
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'

const navigate = vi.fn()
vi.mock('react-router-dom', async orig => ({
    ...(await orig<typeof import('react-router-dom')>()),
    useNavigate: () => navigate
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setTitle: () => {},
        showCenterElement: () => {},
        resetHeader: () => {}
    })
}))
const api = vi.hoisted(() => ({
    getMyMenuRecommendation: vi.fn(),
    getMenuRecommendation: vi.fn(),
    selectRecommendedMenu: vi.fn(),
    sendRecommendationFeedback: vi.fn(),
    undoNotInterested: vi.fn(),
    removeRating: vi.fn()
}))
vi.mock('@/apis/recommendation', async orig => ({
    ...(await orig<typeof import('@/apis/recommendation')>()),
    ...api
}))

import { MenuRecommendPage } from './MenuRecommendPage'
import { peekInviteDraft } from '@/components/features/matching/invitation/sendFlow'

const reco = (over: Record<string, unknown> = {}) => ({
    recommendationId: 7,
    recentMode: 'EXCLUDE',
    cached: false,
    createdAt: '2026-11-29T12:00:00',
    items: [
        { code: 'A', label: '김치찌개', score: 0.9, reasons: ['좋아하는 맛'] },
        { code: 'B', label: '비빔밥', score: 0.8, reasons: [] },
        { code: 'C', label: '우동', score: 0.7, reasons: [] }
    ],
    excludedCodes: [],
    ...over
})
const detail = (over: Record<string, unknown> = {}) => ({
    ...reco(),
    selected: null,
    feedback: { notInterested: [], rating: null },
    ...over
})
const httpError = (status: number) =>
    new AxiosError('fail', 'ERR_BAD_RESPONSE', undefined, undefined, {
        status,
        data: {}
    } as AxiosResponse)

function setup() {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    render(
        <QueryClientProvider client={cache}>
            <MemoryRouter>
                <MenuRecommendPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
    return cache
}

beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
})
afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('추천 화면', () => {
    it("'이걸로 할래요'를 누르면 선택을 보내고 주변 식당 찾기 링크를 준다", async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.selectRecommendedMenu.mockResolvedValue(
            detail({
                selected: { code: 'B', label: '비빔밥', selectedAt: 'x' }
            })
        )
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '비빔밥 이걸로 할래요' })
        )
        await waitFor(() =>
            expect(api.selectRecommendedMenu).toHaveBeenCalledWith(7, 'B')
        )
        const link = await screen.findByRole('link', {
            name: '이 메뉴 파는 주변 식당 찾기'
        })
        expect(link.getAttribute('href')).toBe(
            `/recommend/places?menu=${encodeURIComponent('비빔밥')}`
        )
        expect(
            screen
                .getByRole('button', { name: '비빔밥 이걸로 할래요' })
                .getAttribute('aria-pressed')
        ).toBe('true')
        fireEvent.click(
            screen.getByRole('button', { name: '이 메뉴로 친구 초대하기' })
        )
        expect(navigate).toHaveBeenCalledWith('/matching?tab=invitation')
        expect(peekInviteDraft()).toBe('오늘 비빔밥 어때? 같이 먹자!')
    })

    it('선택을 못 보내면 되돌리고 알린다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.selectRecommendedMenu.mockRejectedValue(httpError(500))
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '우동 이걸로 할래요' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '메뉴를 고르지 못했어요'
        )
        expect(
            screen.queryByRole('link', { name: '이 메뉴 파는 주변 식당 찾기' })
        ).toBeNull()
    })

    it("'관심 없음'은 바로 숨기고, '되돌리기'는 DELETE 뒤 다시 보인다", async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.sendRecommendationFeedback.mockResolvedValue(detail())
        api.undoNotInterested.mockResolvedValue(detail())
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '김치찌개 관심 없음' })
        )
        expect(screen.queryByText('김치찌개')).toBeNull()
        await waitFor(() =>
            expect(api.sendRecommendationFeedback).toHaveBeenCalledWith(
                7,
                'NOT_INTERESTED',
                'A'
            )
        )
        // 다음 메뉴가 첫 추천으로 올라온다.
        expect(
            screen.getByRole('region', { name: '오늘의 추천 메뉴' }).textContent
        ).toContain('비빔밥')
        fireEvent.click(screen.getByRole('button', { name: '되돌리기' }))
        await waitFor(() =>
            expect(api.undoNotInterested).toHaveBeenCalledWith(7, 'A')
        )
        expect(await screen.findByText('김치찌개')).toBeTruthy()
    })

    it('숨기기에 실패하면 다시 보이고 알린다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.sendRecommendationFeedback.mockRejectedValue(httpError(500))
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '우동 관심 없음' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '숨기지 못했어요'
        )
        expect(
            screen.getByRole('button', { name: '우동 이걸로 할래요' })
        ).toBeTruthy()
    })

    it("'다시 추천'은 누르는 동안 막혀 한 번만 보낸다", async () => {
        api.getMyMenuRecommendation.mockResolvedValueOnce(reco())
        let finish: (v: unknown) => void = () => {}
        api.getMyMenuRecommendation.mockReturnValueOnce(
            new Promise(r => (finish = r))
        )
        setup()
        const button = await screen.findByRole('button', {
            name: '다른 메뉴 추천받기'
        })
        fireEvent.click(button)
        fireEvent.click(button)
        const busy = await screen.findByRole('button', {
            name: '새로 고르는 중…'
        })
        expect((busy as HTMLButtonElement).disabled).toBe(true)
        fireEvent.click(busy)
        expect(api.getMyMenuRecommendation).toHaveBeenCalledTimes(2)
        expect(api.getMyMenuRecommendation).toHaveBeenLastCalledWith(5, {
            recentMode: 'EXCLUDE',
            refresh: true
        })
        await act(async () =>
            finish(
                reco({
                    recommendationId: 8,
                    items: [{ code: 'D', label: '냉면', score: 1, reasons: [] }]
                })
            )
        )
        expect(await screen.findByText('냉면')).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '다른 메뉴 추천받기' })
        ).toBeTruthy()
    })

    it('최근 먹은 메뉴를 추천해도 돼요로 바꾸면 다시 요청하고 표시한다', async () => {
        api.getMyMenuRecommendation.mockImplementation(
            async (_k: number, o: { recentMode: string }) =>
                o.recentMode === 'PENALIZE'
                    ? reco({
                          recentMode: 'PENALIZE',
                          items: [
                              {
                                  code: 'B',
                                  label: '비빔밥',
                                  score: 0.8,
                                  reasons: []
                              },
                              {
                                  code: 'A',
                                  label: '김치찌개',
                                  score: 0.5,
                                  reasons: ['최근에 먹은 메뉴예요'],
                                  recent: true
                              }
                          ]
                      })
                    : reco()
        )
        setup()
        await screen.findByText('김치찌개')
        expect(api.getMyMenuRecommendation).toHaveBeenLastCalledWith(5, {
            recentMode: 'EXCLUDE'
        })
        fireEvent.click(screen.getByRole('radio', { name: '추천해도 돼요' }))
        expect(await screen.findByText('최근에 먹었어요')).toBeTruthy()
        // 고른 방식이 무엇을 하는지 설명이 바뀐다
        expect(screen.getByText(/다른 메뉴를 먼저/)).toBeTruthy()
        expect(api.getMyMenuRecommendation).toHaveBeenLastCalledWith(5, {
            recentMode: 'PENALIZE'
        })
        // 같은 이유 문구를 두 번 보이지 않는다.
        expect(screen.queryByText('최근에 먹은 메뉴예요')).toBeNull()
        expect(localStorage.getItem('reco.recentMode')).toBe('PENALIZE')
    })

    it('도움이 됐나요에 좋아요를 보낸다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.sendRecommendationFeedback.mockResolvedValue(
            detail({ feedback: { notInterested: [], rating: 'GOOD' } })
        )
        setup()
        fireEvent.click(await screen.findByRole('button', { name: '좋아요' }))
        await waitFor(() =>
            expect(api.sendRecommendationFeedback).toHaveBeenCalledWith(
                7,
                'GOOD'
            )
        )
        // 평가를 순위에 쓰지 않으므로 지킬 수 없는 약속은 하지 않는다(AI2-04)
        expect(await screen.findByText('알려 줘서 고마워요.')).toBeTruthy()
        expect(screen.queryByText(/다음 추천에 참고/)).toBeNull()
        expect(
            screen
                .getByRole('button', { name: '좋아요' })
                .getAttribute('aria-pressed')
        ).toBe('true')
    })

    it('메뉴를 고르기 전에는 친구 초대 버튼이 없다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        setup()
        expect(await screen.findByText('김치찌개')).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '이 메뉴로 친구 초대하기' })
        ).toBeNull()
    })

    it('좋아요·별로예요는 하나만, 바꿀 수 있고, 다시 누르면 취소된다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.sendRecommendationFeedback.mockResolvedValue(detail())
        api.removeRating.mockResolvedValue(detail())
        setup()
        const pressed = (name: string) =>
            screen.getByRole('button', { name }).getAttribute('aria-pressed')

        fireEvent.click(await screen.findByRole('button', { name: '좋아요' }))
        await waitFor(() =>
            expect(api.sendRecommendationFeedback).toHaveBeenCalledWith(
                7,
                'GOOD'
            )
        )
        expect(await screen.findByText(/알려 줘서 고마워요/)).toBeTruthy()

        fireEvent.click(screen.getByRole('button', { name: '별로예요' }))
        await waitFor(() =>
            expect(api.sendRecommendationFeedback).toHaveBeenCalledWith(
                7,
                'BAD'
            )
        )
        expect(pressed('별로예요')).toBe('true')
        expect(pressed('좋아요')).toBe('false')
        expect(api.removeRating).not.toHaveBeenCalled()

        fireEvent.click(screen.getByRole('button', { name: '별로예요' }))
        await waitFor(() =>
            expect(api.removeRating).toHaveBeenCalledWith(7, 'BAD')
        )
        expect(pressed('별로예요')).toBe('false')
        expect(pressed('좋아요')).toBe('false')
        expect(screen.queryByText(/알려 줘서 고마워요/)).toBeNull()
    })

    it('취소를 못 보내면 원래 선택으로 되돌린다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        api.sendRecommendationFeedback.mockResolvedValue(detail())
        api.removeRating.mockRejectedValue(httpError(500))
        setup()
        fireEvent.click(await screen.findByRole('button', { name: '좋아요' }))
        await screen.findByText(/알려 줘서 고마워요/)
        fireEvent.click(screen.getByRole('button', { name: '좋아요' }))
        expect(await screen.findByText(/의견을 취소하지 못했어요/)).toBeTruthy()
        expect(
            screen
                .getByRole('button', { name: '좋아요' })
                .getAttribute('aria-pressed')
        ).toBe('true')
    })

    it('10분 안 재사용 결과면 이미 숨긴 것·고른 것을 받아 온다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco({ cached: true }))
        api.getMenuRecommendation.mockResolvedValue(
            detail({
                selected: { code: 'C', label: '우동', selectedAt: 'x' },
                feedback: { notInterested: ['A'], rating: null }
            })
        )
        setup()
        expect(
            await screen.findByRole('link', {
                name: '이 메뉴 파는 주변 식당 찾기'
            })
        ).toBeTruthy()
        expect(api.getMenuRecommendation).toHaveBeenCalledWith(7)
        expect(screen.queryByText('김치찌개')).toBeNull()
    })
})

describe('추천 근거 안내(RC-1)', () => {
    it('취향을 반영했으면 그렇게 말하고 취향 등록을 권하지 않는다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(
            reco({ personalized: true, tasteApplied: true })
        )
        setup()
        expect(
            await screen.findByText(
                '내 음식 취향과 최근 3일 동안 먹은 음식을 반영해 골랐어요.'
            )
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '음식 취향 등록하기' })
        ).toBeNull()
        expect(screen.queryByRole('note')).toBeNull()
        expect(
            screen.getByRole('link', { name: '지난 추천 보기' })
        ).toBeTruthy()
    })

    it('최근 식사만 반영했으면 취향 등록으로 보낸다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(
            reco({ personalized: true, tasteApplied: false })
        )
        setup()
        await screen.findByText(
            '최근 3일 동안 먹은 음식은 빼고 골랐어요. 음식 취향을 등록하면 더 잘 맞춰 드려요.'
        )
        fireEvent.click(
            screen.getByRole('button', { name: '음식 취향 등록하기' })
        )
        expect(navigate).toHaveBeenCalledWith('/profile-edit')
    })

    it('알레르기로 걸렀으면 주문 전 확인 안내를 보인다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(
            reco({ personalized: true, allergyFiltered: true })
        )
        setup()
        // 재료표가 아니라 이름으로 짐작한 것임을 밝힌다(AI2-01)
        expect(
            (await screen.findByRole('note')).textContent?.replace(/\s+/g, ' ')
        ).toBe(
            '메뉴 이름으로 재료를 짐작해 알레르기 메뉴를 뺐어요. 식당마다 재료가 다르니 주문 전에 꼭 확인해 주세요.'
        )
    })

    it('옛 서버처럼 근거 값이 없으면 중립 문구만 보인다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        setup()
        expect(
            await screen.findByText('한 끼로 먹기 좋은 메뉴를 골랐어요.')
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '음식 취향 등록하기' })
        ).toBeNull()
    })
})

describe('기본 추천·같은 결과 안내(AI4-03, AI2-05)', () => {
    it('서버가 기본 추천을 주면 목록 위에 한 줄로 알린다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco({ degraded: true }))
        setup()
        expect(
            await screen.findByText('지금은 기본 추천을 보여 드려요.')
        ).toBeTruthy()
        expect(screen.getByText('김치찌개')).toBeTruthy()
    })

    it('degraded·exhausted 가 없으면(옛 서버) 안내가 없다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        setup()
        await screen.findByText('김치찌개')
        expect(screen.queryByText('지금은 기본 추천을 보여 드려요.')).toBeNull()
        expect(screen.queryByText(/더 보여 드릴 메뉴가 없어요/)).toBeNull()
    })

    it('더 보여 줄 메뉴가 없으면 다시 추천 버튼 아래 알리고 취향·알레르기 수정으로 보낸다', async () => {
        api.getMyMenuRecommendation
            .mockResolvedValueOnce(reco())
            .mockResolvedValueOnce(reco({ exhausted: true }))
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '다른 메뉴 추천받기' })
        )
        expect(
            await screen.findByText(
                '지금 조건으로는 더 보여 드릴 메뉴가 없어요.'
            )
        ).toBeTruthy()
        expect(
            screen
                .getByRole('link', { name: '취향·알레르기 수정하기' })
                .getAttribute('href')
        ).toBe('/profile-edit')
    })
})

describe('추천 실패', () => {
    const expectFallback = async (message: string) => {
        const alert = await screen.findByRole('alert')
        expect(alert.textContent).toContain(message)
        expect(
            screen
                .getByRole('link', { name: '메뉴 직접 고르기' })
                .getAttribute('href')
        ).toBe('/recommend/menus')
        expect(
            screen
                .getByRole('link', { name: '주변 식당 찾기' })
                .getAttribute('href')
        ).toBe('/recommend/places')
        expect(
            screen.getByRole('button', { name: '다시 추천받기' })
        ).toBeTruthy()
    }

    it('503이면 안내와 대체 버튼을 보이고, 다시 받으면 목록이 나온다', async () => {
        api.getMyMenuRecommendation
            .mockRejectedValueOnce(httpError(503))
            .mockResolvedValueOnce(reco())
        setup()
        await expectFallback('메뉴 추천 서버에 연결하지 못했어요.')
        fireEvent.click(screen.getByRole('button', { name: '다시 추천받기' }))
        expect(await screen.findByText('김치찌개')).toBeTruthy()
    })

    it('시간 초과', async () => {
        api.getMyMenuRecommendation.mockRejectedValue(
            new AxiosError('timeout', 'ECONNABORTED')
        )
        setup()
        await expectFallback('추천이 너무 오래 걸려요.')
    })

    it('네트워크 끊김', async () => {
        api.getMyMenuRecommendation.mockRejectedValue(
            new AxiosError('Network Error', 'ERR_NETWORK')
        )
        setup()
        await expectFallback('인터넷 연결이 불안정해요.')
    })

    it('빈 결과에도 메뉴 직접 고르기를 준다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco({ items: [] }))
        setup()
        expect(
            await screen.findByText(/지금은 추천할 메뉴가 없어요/)
        ).toBeTruthy()
        expect(
            screen
                .getByRole('link', { name: '메뉴 직접 고르기' })
                .getAttribute('href')
        ).toBe('/recommend/menus')
    })

    it('다시 추천이 실패하면 기존 목록은 두고 대체 길을 보인다', async () => {
        api.getMyMenuRecommendation
            .mockResolvedValueOnce(reco())
            .mockRejectedValueOnce(httpError(503))
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '다른 메뉴 추천받기' })
        )
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toContain(
                '새 추천을 받지 못했어요'
            )
        )
        expect(screen.getByText('김치찌개')).toBeTruthy()
    })
})

describe('경쟁 상태', () => {
    const deferred = <T,>() => {
        let resolve: (v: T) => void = () => {}
        let reject: (e: unknown) => void = () => {}
        const promise = new Promise<T>((res, rej) => {
            resolve = res
            reject = rej
        })
        return { promise, resolve, reject }
    }

    it('연달아 숨기다 앞의 것이 실패하면 그것만 다시 보이고 알린다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        const first = deferred<unknown>()
        const second = deferred<unknown>()
        api.sendRecommendationFeedback
            .mockReturnValueOnce(first.promise)
            .mockReturnValueOnce(second.promise)
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '김치찌개 관심 없음' })
        )
        fireEvent.click(
            screen.getByRole('button', { name: '비빔밥 관심 없음' })
        )
        await waitFor(() =>
            expect(api.sendRecommendationFeedback).toHaveBeenCalledTimes(2)
        )
        await act(async () => second.resolve(detail()))
        await act(async () => first.reject(httpError(500)))
        expect((await screen.findByRole('alert')).textContent).toContain(
            "'김치찌개'을(를) 숨기지 못했어요"
        )
        expect(
            screen.getByRole('button', { name: '김치찌개 이걸로 할래요' })
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '비빔밥 이걸로 할래요' })
        ).toBeNull()
    })

    it('다시 추천 뒤 늦게 온 고르기 응답은 새 추천 화면을 바꾸지 않는다', async () => {
        api.getMyMenuRecommendation.mockResolvedValueOnce(reco())
        const late = deferred<unknown>()
        api.selectRecommendedMenu.mockReturnValueOnce(late.promise)
        setup()
        fireEvent.click(
            await screen.findByRole('button', {
                name: '김치찌개 이걸로 할래요'
            })
        )
        await waitFor(() =>
            expect(api.selectRecommendedMenu).toHaveBeenCalledWith(7, 'A')
        )
        api.getMyMenuRecommendation.mockResolvedValueOnce(
            reco({
                recommendationId: 8,
                items: [
                    { code: 'A', label: '김치찌개', score: 1, reasons: [] },
                    { code: 'D', label: '냉면', score: 0.9, reasons: [] }
                ]
            })
        )
        fireEvent.click(
            screen.getByRole('button', { name: '다른 메뉴 추천받기' })
        )
        expect(await screen.findByText(/냉면/)).toBeTruthy()
        await act(async () =>
            late.resolve(
                detail({
                    selected: { code: 'A', label: '김치찌개', selectedAt: 'x' }
                })
            )
        )
        expect(
            screen
                .getByRole('button', { name: '김치찌개 이걸로 할래요' })
                .getAttribute('aria-pressed')
        ).toBe('false')
        expect(
            screen.queryByRole('link', { name: '이 메뉴 파는 주변 식당 찾기' })
        ).toBeNull()
    })

    it('다시 추천 뒤 늦게 실패한 고르기는 오류를 띄우지 않는다', async () => {
        api.getMyMenuRecommendation.mockResolvedValueOnce(reco())
        const late = deferred<unknown>()
        api.selectRecommendedMenu.mockReturnValueOnce(late.promise)
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '우동 이걸로 할래요' })
        )
        api.getMyMenuRecommendation.mockResolvedValueOnce(
            reco({
                recommendationId: 8,
                items: [{ code: 'D', label: '냉면', score: 1, reasons: [] }]
            })
        )
        fireEvent.click(
            screen.getByRole('button', { name: '다른 메뉴 추천받기' })
        )
        expect(await screen.findByText('냉면')).toBeTruthy()
        await act(async () => late.reject(httpError(500)))
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('숨기기 응답 전에 되돌리면 POST 가 끝난 뒤 DELETE 를 보낸다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        const post = deferred<unknown>()
        api.sendRecommendationFeedback.mockReturnValueOnce(post.promise)
        api.undoNotInterested.mockResolvedValue(detail())
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '김치찌개 관심 없음' })
        )
        fireEvent.click(screen.getByRole('button', { name: '되돌리기' }))
        expect(screen.getByText('김치찌개')).toBeTruthy()
        await act(async () => {})
        expect(api.undoNotInterested).not.toHaveBeenCalled()
        await act(async () => post.resolve(detail()))
        await waitFor(() =>
            expect(api.undoNotInterested).toHaveBeenCalledWith(7, 'A')
        )
    })

    it('숨기기가 실패한 뒤라면 되돌리기는 DELETE 를 보내지 않는다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco())
        const post = deferred<unknown>()
        api.sendRecommendationFeedback.mockReturnValueOnce(post.promise)
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '김치찌개 관심 없음' })
        )
        fireEvent.click(screen.getByRole('button', { name: '되돌리기' }))
        await act(async () => post.reject(httpError(500)))
        expect(api.undoNotInterested).not.toHaveBeenCalled()
        expect(screen.getByText('김치찌개')).toBeTruthy()
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('재사용 결과의 상세가 늦게 와도 그사이 고른 것을 덮지 않는다', async () => {
        api.getMyMenuRecommendation.mockResolvedValue(reco({ cached: true }))
        const late = deferred<unknown>()
        api.getMenuRecommendation.mockReturnValueOnce(late.promise)
        api.selectRecommendedMenu.mockResolvedValue(
            detail({
                selected: { code: 'B', label: '비빔밥', selectedAt: 'x' }
            })
        )
        setup()
        fireEvent.click(
            await screen.findByRole('button', { name: '비빔밥 이걸로 할래요' })
        )
        await act(async () =>
            late.resolve(
                detail({
                    cached: false,
                    selected: { code: 'C', label: '우동', selectedAt: 'x' },
                    feedback: { notInterested: ['A'], rating: null }
                })
            )
        )
        expect(
            screen
                .getByRole('button', { name: '비빔밥 이걸로 할래요' })
                .getAttribute('aria-pressed')
        ).toBe('true')
        expect(screen.getByText('김치찌개')).toBeTruthy()
    })
})
