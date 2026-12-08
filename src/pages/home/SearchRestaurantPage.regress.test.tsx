// BUG-G2a-06, G6-02 회귀: 식당 검색 결과는 마지막 검색 것만 보이고, 새 목록에 없는 식당은 선택이 풀린다.
// 예전에는 늦게 도착한 앞 검색 결과가 새 결과를 덮었고, 화면에 없는 식당이 고른 채로 남아 그대로 게시됐다.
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

// 나가기 확인(useLeaveGuard)은 데이터 라우터 밖이면 그리지 않는다
vi.mock('react-router-dom', async () => ({
    useNavigate: () => vi.fn(),
    UNSAFE_DataRouterContext: (await import('react')).createContext(null),
    useBlocker: () => ({ state: 'unblocked' })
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

describe('SearchRestaurantPage 검색 결과와 선택', () => {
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

    it('늦게 도착한 앞 검색 결과는 버린다', () => {
        render(<SearchRestaurantPage />)
        search('느린')
        search('빠른')
        answer('빠른', ['빠른 식당'])
        answer('느린', ['느린 식당'])

        expect(screen.getByText('빠른 식당')).toBeTruthy()
        expect(screen.queryByText('느린 식당')).toBeNull()
    })

    it('새 목록에 없는 식당은 선택이 풀려 게시할 수 없다', () => {
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))
        expect(submit().disabled).toBe(false)
        // 카카오 이름은 보내지 않고 장소 ID 와 사용자가 친 검색어만(C-KP1)
        expect(useArticleStore.getState().restaurant).toMatchObject({
            placeId: '김밥 식당',
            query: '김밥'
        })
        expect(useArticleStore.getState().restaurant).not.toHaveProperty(
            'placeName'
        )

        search('국밥')
        answer('국밥', ['국밥 식당'])
        expect(submit().disabled).toBe(true)
        expect(useArticleStore.getState().restaurant).toBeNull()
    })

    it('새 목록에도 있는 식당은 선택이 남는다', () => {
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))

        search('김밥 식당')
        answer('김밥 식당', ['김밥 식당', '김밥 식당 2호점'])
        expect(submit().disabled).toBe(false)
        expect(useArticleStore.getState().restaurant?.placeId).toBe('김밥 식당')
    })

    it('결과가 없으면 선택이 풀리고 안내가 나온다', () => {
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])
        fireEvent.click(screen.getByText('김밥 식당'))

        search('없는곳')
        answer('없는곳', [])
        expect(submit().disabled).toBe(true)
        expect(
            screen.getByText('검색 결과가 없어요. 다른 이름으로 검색해 보세요.')
        ).toBeTruthy()
    })

    it('사진 위치를 읽는 동안 한 검색 결과를 주변 식당 목록이 덮지 않는다', async () => {
        let resolveExif: (v: object) => void = () => {}
        pending.exif = () => new Promise(res => (resolveExif = res))
        render(<SearchRestaurantPage />)
        search('김밥')
        answer('김밥', ['김밥 식당'])

        // 검색 뒤에야 사진 위치 읽기가 끝난다
        await act(async () => resolveExif({ latitude: 37, longitude: 127 }))
        act(() =>
            pending.nearby.forEach(done =>
                done([{ id: '주변', place_name: '주변 식당' }])
            )
        )

        expect(screen.getByText('김밥 식당')).toBeTruthy()
        expect(screen.queryByText('주변 식당')).toBeNull()
    })
})
