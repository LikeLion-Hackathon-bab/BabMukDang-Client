// D-03: 집밥·학식·편의점처럼 고를 식당이 없어도 '식당 없이 올리기'로 게시할 수 있다.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Place = { id: string; place_name: string }
type Callback = (data: Place[], status: string) => void
const pending = vi.hoisted(() => ({
    list: [] as { keyword: string; done: Callback }[],
    nearby: [] as ((data: Place[]) => void)[],
    // 사진 위치 읽기. 기본은 위치 없음, 시험에서 늦게 끝나게 바꿀 수 있다.
    exif: () => Promise.resolve({}) as Promise<object>
}))

vi.mock('react-router-dom', async (importOriginal) => ({
    ...(await importOriginal<typeof import('react-router-dom')>()),
    useNavigate: () => vi.fn()
}))
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))
vi.mock('exifr', () => ({ default: { parse: () => pending.exif() } }))
vi.mock('@/lib/kakaoMapEnv', () => ({ kakaoMapErrorMessage: () => '' }))
vi.mock('@/apis/upload', () => ({ isUploadFileError: () => false }))
vi.mock('@/query', () => ({
    useUploadArticle: () => ({ mutate: vi.fn(), isPending: false })
}))
vi.mock('@/hooks', () => ({
    useBottomNav: () => ({ showBottomNav: () => {}, hideBottomNav: () => {} }),
    useKakaoMap: () => ({
        isLoaded: true,
        error: null,
        kakao: {
            maps: {
                services: {
                    Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT' },
                    SortBy: { DISTANCE: 'DISTANCE' }
                }
            }
        },
        createPlaces: () => ({
            keywordSearch: (keyword: string, done: Callback) =>
                pending.list.push({ keyword, done }),
            categorySearch: (_code: string, done: (data: Place[]) => void) =>
                pending.nearby.push(done)
        })
    })
}))
vi.mock('@/components', () => ({
    SearchInput: ({ handleSearch }: { handleSearch: (k: string) => void }) => (
        <input
            aria-label="검색"
            onKeyDown={e =>
                e.key === 'Enter' && handleSearch(e.currentTarget.value)
            }
        />
    ),
    RestaurantCard: ({
        restaurant,
        onClick
    }: {
        restaurant: Place
        onClick: () => void
    }) => <button onClick={onClick}>{restaurant.place_name}</button>
}))
vi.mock('@/store', async () => ({
    useArticleStore: (await import('@/store/articleStore')).useArticleStore,
    useAuthStore: () => ({ userId: '1' })
}))

import { useArticleStore } from '@/store/articleStore'
import { SearchRestaurantPage } from './SearchRestaurantPage'

const search = (keyword: string) => {
    const input = screen.getByLabelText('검색') as HTMLInputElement
    fireEvent.change(input, { target: { value: keyword } })
    fireEvent.keyDown(input, { key: 'Enter' })
}
const answer = (keyword: string, names: string[]) =>
    act(() => {
        const found = pending.list.find(p => p.keyword === keyword)!
        found.done(
            names.map(name => ({ id: name, place_name: name })),
            names.length ? 'OK' : 'ZERO_RESULT'
        )
    })
const submit = () =>
    screen.getByRole('button', {
        name: '게시물 업로드하기'
    }) as HTMLButtonElement
const noRestaurant = () =>
    screen.getByRole('button', { name: /식당 없이 올리기/ })

describe('SearchRestaurantPage 식당 없이 올리기(D-03)', () => {
    beforeEach(() => {
        pending.list = []
        pending.nearby = []
        pending.exif = () => Promise.resolve({})
        useArticleStore.setState({
            image: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
            restaurant: null
        })
    })
    afterEach(cleanup)

    it('식당을 안 골라도 식당 없이 올리기를 누르면 게시할 수 있고 식당은 비어 간다', () => {
        render(<SearchRestaurantPage />)
        expect(submit().disabled).toBe(true)
        fireEvent.click(noRestaurant())
        expect(noRestaurant().getAttribute('aria-pressed')).toBe('true')
        expect(submit().disabled).toBe(false)
        const req = useArticleStore
            .getState()
            .buildRequest?.('https://cdn/x.jpg')
        expect(req?.restaurant).toBeNull()
    })

    it('식당을 고른 뒤 식당 없이 올리기를 누르면 고른 식당이 풀린다', () => {
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))
        expect(useArticleStore.getState().restaurant).not.toBeNull()
        fireEvent.click(noRestaurant())
        expect(useArticleStore.getState().restaurant).toBeNull()
        expect(submit().disabled).toBe(false)
    })

    it('식당 없이 올리기를 누른 뒤 식당을 고르면 그 식당으로 간다', () => {
        render(<SearchRestaurantPage />)
        fireEvent.click(noRestaurant())
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))
        expect(noRestaurant().getAttribute('aria-pressed')).toBe('false')
        expect(useArticleStore.getState().restaurant?.placeId).toBe('김밥 식당')
    })

    it('한 번 더 누르면 해제돼 다시 식당을 골라야 한다', () => {
        render(<SearchRestaurantPage />)
        fireEvent.click(noRestaurant())
        fireEvent.click(noRestaurant())
        expect(submit().disabled).toBe(true)
    })
})
