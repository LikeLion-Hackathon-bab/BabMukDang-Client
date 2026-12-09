// 글 고치기(#423): 지금 값으로 채우고, 바꾼 것만 저장한다. 24시간이 지나면 사진·끼니는 잠근다.
// 태그를 거절한 친구는 다시 고를 수 없다. 다른 기기에서 먼저 고쳤으면(409) 안내하고 다시 불러온다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import type { ArticleTagResponse } from '@/apis/article'

let article: Record<string, unknown>
let tags: ArticleTagResponse[]
let articleError: AxiosError | null = null
const refetch = vi.fn()
const mutate = vi.fn()
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: '2' }) }))
vi.mock('@/apis/upload', () => ({
    checkPickedFile: vi.fn(),
    checkPickedImageReadable: vi.fn()
}))
vi.mock('@/components', () => ({
    RestaurantCard: () => null,
    SearchInput: () => null
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() }),
    useKakaoMap: () => ({
        isLoaded: false,
        error: null,
        kakao: null,
        createPlaces: () => null
    })
}))
vi.mock('@/query', () => ({
    useGetArticle: () => ({
        data: articleError ? undefined : article,
        isLoading: false,
        error: articleError,
        refetch
    }),
    useArticleTags: () => ({
        data: tags,
        isLoading: false,
        error: null,
        refetch
    }),
    useEditArticle: () => ({ mutate, isPending: false })
}))
vi.mock('@/query/friendsQuery', () => ({
    useFriendMeals: () => ({
        data: {
            data: [
                { memberId: 3, userName: '수락친구' },
                { memberId: 4, userName: '거절친구' },
                { memberId: 5, userName: '새친구' }
            ]
        },
        isLoading: false
    })
}))

import { EditPostPage } from './EditPostPage'

const tag = (memberId: number, status: ArticleTagResponse['status']) => ({
    tagId: memberId * 10,
    articleId: 1,
    memberId,
    username: `친구${memberId}`,
    profileImageUrl: null,
    status
})

const page = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/post/1/edit']}>
                <Routes>
                    <Route
                        path="/post/:postId/edit"
                        element={<EditPostPage />}
                    />
                    <Route
                        path="/post/:postId"
                        element={<p>글 화면</p>}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )

beforeEach(() => {
    articleError = null
    mutate.mockReset()
    refetch.mockReset()
    article = {
        articleId: 1,
        authorId: 2,
        authorUsername: '글쓴이',
        imageUrl: 'https://cdn.example.com/articles/2/a.jpg',
        mealDate: '2026-11-30',
        mealTime: '12:00:00',
        restaurant: { placeId: '9', placeName: '김밥천국', x: 127, y: 37 },
        likeCount: 3,
        commentCount: 1,
        likedByMe: false,
        createdAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
        expiresAt: '',
        version: 4,
        editedAt: null
    }
    tags = [tag(3, 'ACCEPTED'), tag(4, 'DECLINED')]
})
afterEach(() => cleanup())

describe('글 고치기', () => {
    it('바꾼 게 없으면 저장할 수 없고, 끼니·태그를 바꾸면 그 값과 version 을 보낸다', () => {
        page()
        const save = screen.getByRole('button', { name: '고친 내용 저장' })
        expect((save as HTMLButtonElement).disabled).toBe(true)

        fireEvent.click(screen.getByRole('button', { name: /식사 시간 점심/ }))
        expect(
            screen.getByRole('button', { name: /식사 시간 점저/ })
        ).toBeTruthy()
        fireEvent.click(
            screen.getByRole('button', { name: '@수락친구 태그 빼기' })
        )
        fireEvent.click(screen.getByRole('button', { name: '친구 태그하기' }))
        fireEvent.click(screen.getByRole('button', { name: '새친구' }))
        expect((save as HTMLButtonElement).disabled).toBe(false)
        fireEvent.click(save)

        expect(mutate).toHaveBeenCalledTimes(1)
        expect(mutate.mock.calls[0][0]).toMatchObject({
            articleId: 1,
            version: 4,
            imageUrl: 'https://cdn.example.com/articles/2/a.jpg',
            newPhoto: null,
            mealTime: '16:00:00',
            restaurant: { placeId: '9' },
            taggedMemberIds: [5]
        })
    })

    it('태그를 거절한 친구는 고를 수 없다', () => {
        page()
        fireEvent.click(screen.getByRole('button', { name: '친구 태그하기' }))
        const refused = screen.getByRole('button', { name: /거절친구/ })
        expect((refused as HTMLButtonElement).disabled).toBe(true)
        expect(screen.getByText('태그를 거절했어요')).toBeTruthy()
    })

    it('올린 지 24시간이 지나면 사진·끼니는 잠그고 안내한다', () => {
        article.createdAt = new Date(
            Date.now() - 25 * 60 * 60 * 1000
        ).toISOString()
        page()
        expect(screen.queryByRole('button', { name: '사진 바꾸기' })).toBeNull()
        const meal = screen.getByRole('button', { name: /식사 시간 점심/ })
        expect((meal as HTMLButtonElement).disabled).toBe(true)
        expect(
            screen.getByText(/24시간이 지나 사진과 끼니는 바꿀 수 없어요/)
        ).toBeTruthy()
    })

    it('다른 기기에서 먼저 고쳤으면(409) 안내하고 다시 불러온다', () => {
        mutate.mockImplementation((_vars, opts) =>
            opts.onError(
                new AxiosError('x', '409', undefined, undefined, {
                    status: 409,
                    statusText: '',
                    headers: {},
                    config: { headers: new AxiosHeaders() },
                    data: { code: 'ARTICLE_EDIT_CONFLICT' }
                })
            )
        )
        // 다시 불러오면 새 version 이 와서 폼이 새로 마운트된다. 그래도 안내는 남아야 한다
        refetch.mockImplementation(() => {
            article = { ...article, version: 5 }
        })
        page()
        fireEvent.click(screen.getByRole('button', { name: /식사 시간 점심/ }))
        fireEvent.click(screen.getByRole('button', { name: '고친 내용 저장' }))
        expect(refetch).toHaveBeenCalled()
        expect(screen.getByRole('alert').textContent).toMatch(
            '다른 기기에서 먼저 고쳤어요'
        )
        // 입력은 서버 값(점심)으로 다시 채워졌다
        expect(
            screen.getByRole('button', { name: /식사 시간 점심/ })
        ).toBeTruthy()
    })

    it('나만 보기 글은 친구를 새로 태그할 수 없다', () => {
        article = { ...article, visibility: 'PRIVATE' }
        page()
        expect(
            screen.queryByRole('button', { name: '친구 태그하기' })
        ).toBeNull()
        expect(
            screen.getByText('나만 보기 글에는 친구를 새로 태그할 수 없어요.')
        ).toBeTruthy()
        // 이미 있던 태그는 뺄 수 있다
        expect(
            screen.getByRole('button', { name: '@수락친구 태그 빼기' })
        ).toBeTruthy()
    })

    it('저장하면 글 화면으로 돌아간다', () => {
        mutate.mockImplementation((_vars, opts) =>
            opts.onSuccess({
                articleId: 1,
                version: 5,
                editedAt: 'x',
                photoChanged: false
            })
        )
        page()
        fireEvent.click(screen.getByRole('button', { name: /식사 시간 점심/ }))
        fireEvent.click(screen.getByRole('button', { name: '고친 내용 저장' }))
        expect(screen.getByText('글 화면')).toBeTruthy()
    })

    it('운영자가 숨긴 내 글(404 ARTICLE_HIDDEN)이면 숨김 안내와 이의 제기 버튼(C-UX2b)', () => {
        articleError = new AxiosError('x', '404', undefined, undefined, {
            status: 404,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: { code: 'ARTICLE_HIDDEN' }
        })
        page()
        expect(
            screen.getByRole('heading', {
                name: '내 밥 인증이 운영정책에 따라 숨겨졌어요'
            })
        ).toBeTruthy()
        expect(
            screen
                .getByRole('link', { name: '이의 제기하기' })
                .getAttribute('href')
        ).toBe('/settings/inquiries/new?appeal=article-1')
        expect(screen.queryByText(/밥 인증을 찾을 수 없어요/)).toBeNull()
    })

    it('고치는 사이 숨겨져 저장이 404 ARTICLE_HIDDEN 이면 다시 불러와 숨김 안내로 바뀐다(C-UX2c)', () => {
        const hidden = new AxiosError('x', '404', undefined, undefined, {
            status: 404,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: { code: 'ARTICLE_HIDDEN' }
        })
        mutate.mockImplementation((_vars, opts) => opts.onError(hidden))
        // 다시 불러오면 서버가 상세도 ARTICLE_HIDDEN 으로 답한다
        refetch.mockImplementation(() => {
            articleError = hidden
        })
        page()
        fireEvent.click(screen.getByRole('button', { name: /식사 시간 점심/ }))
        fireEvent.click(screen.getByRole('button', { name: '고친 내용 저장' }))
        expect(refetch).toHaveBeenCalled()
        expect(
            screen.getByRole('heading', {
                name: '내 밥 인증이 운영정책에 따라 숨겨졌어요'
            })
        ).toBeTruthy()
        expect(screen.queryByText(/삭제됐을 수 있어요/)).toBeNull()
    })

    it('옛 서버의 404(ARTICLE_NOT_FOUND)는 지금처럼 없는 글 안내', () => {
        articleError = new AxiosError('x', '404', undefined, undefined, {
            status: 404,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: { code: 'ARTICLE_NOT_FOUND' }
        })
        page()
        expect(screen.getByText(/밥 인증을 찾을 수 없어요/)).toBeTruthy()
        expect(screen.queryByRole('link', { name: '이의 제기하기' })).toBeNull()
    })
})
