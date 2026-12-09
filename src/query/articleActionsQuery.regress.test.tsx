import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
    setHidden: vi.fn(async () => undefined)
}))
vi.mock('@/apis/article', () => ({
    setArticleHiddenInMyFeed: api.setHidden,
    changeArticleVisibility: vi.fn(),
    updateArticleComment: vi.fn()
}))

import { useHideArticleInMyFeed } from './articleActionsQuery'

const post = (id: number) => ({ articleId: id, authorId: 2 })

function setup(initial: unknown) {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } }
    })
    cache.setQueryData(['homeArticles'], initial)
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={cache}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useHideArticleInMyFeed(), { wrapper })
    return { cache, result }
}

describe('홈에서 숨기기(#348)', () => {
    it('누르면 응답 전에 홈 피드 캐시에서 그 글만 뺀다(한 쪽 모양)', async () => {
        let release: () => void = () => {}
        api.setHidden.mockImplementationOnce(
            () => new Promise<undefined>(r => (release = () => r(undefined)))
        )
        const { cache, result } = setup({ content: [post(1), post(2)] })
        act(() => result.current.mutate({ articleId: 1, hidden: true }))
        await waitFor(() =>
            expect(
                (
                    cache.getQueryData(['homeArticles']) as {
                        content: { articleId: number }[]
                    }
                ).content.map(p => p.articleId)
            ).toEqual([2])
        )
        expect(api.setHidden).toHaveBeenCalledWith(1, true)
        release()
    })

    it('이어 불러오기(pages) 모양도 다룬다', async () => {
        const { cache, result } = setup({
            pages: [{ content: [post(1), post(2)] }, { content: [post(3)] }],
            pageParams: [0, 1]
        })
        act(() => result.current.mutate({ articleId: 3, hidden: true }))
        await waitFor(() =>
            expect(
                (
                    cache.getQueryData(['homeArticles']) as {
                        pages: { content: { articleId: number }[] }[]
                    }
                ).pages.map(p => p.content.length)
            ).toEqual([2, 0])
        )
    })

    it('되돌리기(hidden=false)는 캐시에서 빼지 않는다', async () => {
        const { cache, result } = setup({ content: [post(1)] })
        act(() => result.current.mutate({ articleId: 1, hidden: false }))
        await waitFor(() =>
            expect(api.setHidden).toHaveBeenCalledWith(1, false)
        )
        expect(
            (cache.getQueryData(['homeArticles']) as { content: unknown[] })
                .content
        ).toHaveLength(1)
    })
})

// 숨기기·공개 범위 바꾸기 뒤 친구 프로필의 글 목록(['articlesByMember', id])도 다시 받게 한다(C-CL6).
// 예전에는 어느 쿼리도 쓰지 않는 'articlesByAuthor' 를 무효화해 친구 프로필 목록이 낡은 채 남았다.
describe('친구 프로필 글 목록 새로 받기(C-CL6)', () => {
    it('홈에서 숨기면 친구 프로필 글 목록을 낡음으로 표시한다', async () => {
        const { cache, result } = setup({ content: [post(1)] })
        cache.setQueryData(['articlesByMember', 2], { data: [post(1)] })
        act(() => result.current.mutate({ articleId: 1, hidden: true }))
        await waitFor(() =>
            expect(
                cache.getQueryState(['articlesByMember', 2])?.isInvalidated
            ).toBe(true)
        )
    })
})
