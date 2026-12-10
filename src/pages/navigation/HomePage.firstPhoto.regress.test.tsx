// C-PF7: 홈 첫 카드 사진이 올 때까지 2번째 이후 카드 사진을 받지 않는다(느린 망에서 첫 사진과 대역을 나누지 않게).
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
    profile: undefined as unknown,
    pending: false,
    onRefresh: null as null | (() => Promise<unknown>)
}))

vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setLeftElement: () => {},
        hideCenterElement: () => {},
        resetHeader: () => {},
        showRightButton: () => {}
    })
}))
vi.mock('@/assets/icons', () => ({ LogoTextIcon: () => null }))
vi.mock('@/components', () => ({
    // 받은 값만 그대로 보인다
    PostCard: (p: {
        post: { articleId: number }
        deferImage?: boolean
        onImageSettled?: () => void
    }) => (
        <button
            type="button"
            data-testid={`card-${p.post.articleId}`}
            data-defer={String(Boolean(p.deferImage))}
            onClick={() => p.onImageSettled?.()}
        />
    ),
    PostEmptyView: () => null,
    UploadButton: () => null
}))
vi.mock('@/components/features/home/PullRefreshIndicator', () => ({
    PullRefreshIndicator: () => null
}))
vi.mock('@/query', () => ({
    useGetHomeArticles: () => ({
        posts: [1, 2, 3].map(articleId => ({ articleId })),
        isLoading: false,
        error: null,
        refetch: () => Promise.resolve({ isError: false }),
        hasNextPage: false,
        fetchNextPage: () => {},
        isFetchingNextPage: false,
        isFetchNextPageError: false,
        isFetching: false
    })
}))
vi.mock('@/components/features/home/ActiveRoomBar', () => ({
    ActiveRoomBar: () => null
}))
vi.mock('@/query/profileQuery', () => ({
    useGetMyProfileDetail: () => ({ data: h.profile, isPending: h.pending })
}))
vi.mock('@/hooks/usePullToRefresh', () => ({
    usePullToRefresh: (_ref: unknown, onRefresh: () => Promise<unknown>) => {
        h.onRefresh = onRefresh
        return { refresh: onRefresh, isRefreshing: () => false }
    }
}))

import { HomePage } from './HomePage'

const draw = () =>
    render(
        <MemoryRouter>
            <HomePage />
        </MemoryRouter>
    )
const deferOf = (id: number) =>
    screen.getByTestId(`card-${id}`).getAttribute('data-defer')

describe('홈 첫 사진 먼저 받기(C-PF7)', () => {
    beforeEach(() => {
        sessionStorage.clear()
        h.profile = undefined
        h.pending = false
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
    })

    it('첫 카드 사진이 올 때까지 나머지 카드 사진은 미룬다', () => {
        draw()
        expect([deferOf(1), deferOf(2), deferOf(3)]).toEqual([
            'false',
            'true',
            'true'
        ])
        // 첫 카드 사진이 왔다(onLoad·onError)
        fireEvent.click(screen.getByTestId('card-1'))
        expect([deferOf(1), deferOf(2), deferOf(3)]).toEqual([
            'false',
            'false',
            'false'
        ])
    })

    it('첫 사진이 8초 안에 안 오면 기다리지 않고 나머지도 받는다', () => {
        vi.useFakeTimers()
        draw()
        expect(deferOf(2)).toBe('true')
        act(() => {
            vi.advanceTimersByTime(8_000)
        })
        expect(deferOf(2)).toBe('false')
    })
})
