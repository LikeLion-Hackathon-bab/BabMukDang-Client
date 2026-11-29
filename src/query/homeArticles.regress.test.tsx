// BUG-G2a-01 회귀: 홈은 10건씩 이어서 불러온다. 다음 쪽이 실패해도 불러온 글은 남는다.
import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const getHomeArticles = vi.hoisted(() => vi.fn())
vi.mock('@/apis', () => ({ getHomeArticles }))

import { useGetHomeArticles } from './articlesQuery'

const page = (number: number, ids: number[], last: boolean) => ({
    number,
    last,
    content: ids.map(articleId => ({ articleId, taggedMemberIds: [] }))
})
const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
        client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }>
        {children}
    </QueryClientProvider>
)

afterEach(() => vi.clearAllMocks())

describe('useGetHomeArticles', () => {
    it('다음 쪽을 이어 불러와 14건을 모두 준다', async () => {
        getHomeArticles.mockImplementation(async (p: number) =>
            p === 0
                ? page(0, [14, 13, 12, 11, 10, 9, 8, 7, 6, 5], false)
                : page(1, [5, 4, 3, 2, 1], true)
        )
        const { result } = renderHook(() => useGetHomeArticles(), { wrapper })
        await waitFor(() => expect(result.current.posts).toHaveLength(10))
        expect(result.current.hasNextPage).toBe(true)

        await act(() => result.current.fetchNextPage())
        await waitFor(() => expect(result.current.posts).toHaveLength(14))
        expect(getHomeArticles).toHaveBeenNthCalledWith(1, 0)
        expect(getHomeArticles).toHaveBeenNthCalledWith(2, 1)
        expect(result.current.hasNextPage).toBe(false)
    })

    it('다음 쪽이 실패하면 불러온 10건은 남고 실패를 알린다', async () => {
        getHomeArticles.mockImplementation(async (p: number) => {
            if (p === 0) return page(0, [10, 9, 8, 7, 6, 5, 4, 3, 2, 1], false)
            throw new Error('500')
        })
        const { result } = renderHook(() => useGetHomeArticles(), { wrapper })
        await waitFor(() => expect(result.current.posts).toHaveLength(10))

        await act(() => result.current.fetchNextPage())
        await waitFor(() =>
            expect(result.current.isFetchNextPageError).toBe(true)
        )
        expect(result.current.posts).toHaveLength(10)
    })
})
