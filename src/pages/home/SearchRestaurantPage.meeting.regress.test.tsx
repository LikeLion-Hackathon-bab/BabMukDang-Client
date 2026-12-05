// D-01: 밥약에서 이어 올리면 밥약 식당이 미리 골라져 있고, 검색해 다른 식당을 고르면 바뀐다.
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

vi.mock('react-router-dom', async importOriginal => ({
    ...(await importOriginal<typeof import('react-router-dom')>()),
    useNavigate: () => vi.fn(),
    // 올린 뒤 사진을 비우면(FL-05) 이 화면은 홈으로 보내는 Navigate 를 그린다. 라우터 없이 그리므로 비워 둔다
    Navigate: () => null
}))
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))
vi.mock('exifr', () => ({ default: { parse: () => pending.exif() } }))
vi.mock('@/lib/kakaoMapEnv', () => ({ kakaoMapErrorMessage: () => '' }))
vi.mock('@/apis/upload', () => ({ isUploadFileError: () => false }))
// 올리기는 바로 성공한 것으로 본다
vi.mock('@/query', () => ({
    useUploadArticle: (onSuccess: () => void) => ({
        mutate: () => onSuccess(),
        isPending: false
    })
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

describe('SearchRestaurantPage 밥약에서 이어 올리기(D-01)', () => {
    beforeEach(() => {
        pending.list = []
        pending.nearby = []
        pending.exif = () => Promise.resolve({})
        useArticleStore.setState({
            image: new File(['x'], 'a.jpg', { type: 'image/jpeg' }),
            restaurant: { placeId: '999', label: '지난 글 식당' },
            draft: {
                taggedMemberIds: [2],
                mealTime: '18:00:00',
                restaurant: {
                    placeId: '777',
                    query: '국밥',
                    label: '국밥 식당'
                },
                restaurantLabel: '국밥 식당'
            }
        })
    })
    afterEach(() => {
        cleanup()
        useArticleStore.setState({ draft: null })
    })

    it('밥약 식당이 골라진 채로 시작해 바로 게시할 수 있다', () => {
        render(<SearchRestaurantPage />)
        expect(screen.getByText('밥약에서 고른 식당')).toBeTruthy()
        expect(
            (
                screen.getByLabelText(
                    /친구들에게 보일 식당 이름/
                ) as HTMLInputElement
            ).value
        ).toBe('국밥 식당')
        expect(submit().disabled).toBe(false)
        expect(useArticleStore.getState().restaurant).toEqual({
            placeId: '777',
            query: '국밥',
            label: '국밥 식당'
        })
    })

    it('검색해 다른 식당을 고르면 그 식당으로 바뀐다', () => {
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))
        expect(screen.queryByText('밥약에서 고른 식당')).toBeNull()
        expect(useArticleStore.getState().restaurant?.placeId).toBe('김밥 식당')
    })

    it('초안이 없으면 지난 글 식당이 남지 않는다', () => {
        useArticleStore.setState({ draft: null })
        render(<SearchRestaurantPage />)
        expect(useArticleStore.getState().restaurant).toBeNull()
        expect(submit().disabled).toBe(true)
    })

    it('식당 없이 올리기를 켰다 끄면 밥약 식당으로 돌아간다', () => {
        render(<SearchRestaurantPage />)
        const toggle = screen.getByRole('button', { name: /식당 없이 올리기/ })
        fireEvent.click(toggle)
        expect(useArticleStore.getState().restaurant).toBeNull()
        expect(screen.queryByText('밥약에서 고른 식당')).toBeNull()
        fireEvent.click(toggle)
        expect(screen.getByText('밥약에서 고른 식당')).toBeTruthy()
        expect(useArticleStore.getState().restaurant).toEqual({
            placeId: '777',
            query: '국밥',
            label: '국밥 식당'
        })
        expect(submit().disabled).toBe(false)
    })

    it('올리기가 끝나면 밥약 초안을 버린다', () => {
        render(<SearchRestaurantPage />)
        fireEvent.click(submit())
        expect(useArticleStore.getState().draft).toBeNull()
    })
})
