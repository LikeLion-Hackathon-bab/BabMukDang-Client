// BUG-G2a-08 회귀: 고른 사진 없이 작성 화면을 열면(새로 고침, 주소로 바로 들어옴) 홈으로 돌아간다.
// 예전에는 빈 미리보기와 꺼진 버튼만 남아 아무것도 할 수 없었다.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))
vi.mock('exifr', () => ({ default: { parse: async () => ({}) } }))
vi.mock('@/lib/kakaoMapEnv', () => ({ kakaoMapErrorMessage: () => '' }))
vi.mock('@/apis/upload', () => ({ isUploadFileError: () => false }))
vi.mock('@/query', () => ({
    useUploadArticle: () => ({ mutate: vi.fn(), isPending: false })
}))
vi.mock('@/query/friendsQuery', () => ({
    useFriendMeals: () => ({
        data: { data: [] },
        isLoading: false,
        isError: false,
        refetch: vi.fn()
    })
}))
vi.mock('@/hooks', () => ({
    useBottomNav: () => ({ showBottomNav: () => {}, hideBottomNav: () => {} }),
    useHeader: () => ({ setTitle: () => {}, resetHeader: () => {} }),
    useKakaoMap: () => ({
        isLoaded: false,
        error: null,
        kakao: null,
        createPlaces: () => null
    })
}))
vi.mock('@/components', () => ({
    SearchInput: () => <input aria-label="검색" />,
    RestaurantCard: () => null,
    MutalButton: ({ text }: { text: string }) => <button>{text}</button>
}))
vi.mock('@/store', async () => ({
    useArticleStore: (await import('@/store/articleStore')).useArticleStore,
    useAuthStore: () => ({ userId: '1' })
}))

import { useArticleStore } from '@/store/articleStore'
import { SearchRestaurantPage } from './SearchRestaurantPage'
import { UploadPage } from './UploadPage'

const open = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/"
                    element={<p>홈 화면</p>}
                />
                <Route
                    path="/upload"
                    element={<UploadPage />}
                />
                <Route
                    path="/search-restaurant"
                    element={<SearchRestaurantPage />}
                />
            </Routes>
        </MemoryRouter>
    )

describe('사진 없이 연 작성 화면', () => {
    beforeEach(() => useArticleStore.setState({ image: null }))
    afterEach(cleanup)

    it('/upload 는 홈으로 돌아간다', () => {
        open('/upload')
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })

    it('/search-restaurant 는 홈으로 돌아간다', () => {
        open('/search-restaurant')
        expect(screen.getByText('홈 화면')).toBeTruthy()
    })

    it('사진이 있으면 작성 화면이 그대로 열린다', () => {
        useArticleStore.setState({
            image: new File(['x'], 'a.jpg', { type: 'image/jpeg' })
        })
        open('/search-restaurant')
        expect(screen.queryByText('홈 화면')).toBeNull()
        expect(
            screen.getByRole('button', { name: '게시물 업로드하기' })
        ).toBeTruthy()
        cleanup()
        open('/upload')
        expect(screen.queryByText('홈 화면')).toBeNull()
    })
})
