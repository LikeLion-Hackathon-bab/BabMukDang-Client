// 홈에서 숨기기 회귀: 숨기면 카드가 홈 목록에서 바로 빠져 머리 컴포넌트가 사라진다.
// 그래도 "숨겼어요 · 되돌리기" 안내는 떠야 하고, 되돌리기를 누르면 숨김을 푼다.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const hide = vi.fn(() => Promise.resolve())
const undo = vi.fn(() => Promise.resolve())
vi.mock('@/assets/icons', () => {
    const I = () => <svg />
    return {
        HeartIcon: I,
        CommentIcon: I,
        HeartFilledIcon: I,
        HeartWhiteIcon: I,
        LocationGrayIcon: I,
        ProfileDefaultIcon: I,
        KebabIcon: I
    }
})
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: '1' }) }))
vi.mock('@/query', () => ({
    useLikeArticle: () => ({ mutate: vi.fn(), isPending: false }),
    useDeleteArticle: () => ({ mutate: vi.fn(), isPending: false }),
    useChangeArticleVisibility: () => ({ mutate: vi.fn(), isPending: false }),
    useHideArticleInMyFeed: () => ({ mutateAsync: hide, isPending: false }),
    useUndoHideInMyFeed: () => undo,
    useGetProfiles: () => ({ data: [] })
}))
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries: vi.fn() })
}))
vi.mock('@/components', async () => ({
    TagPerson: (await import('@/components/shared/TagPerson')).TagPerson,
    KebabButton: ({
        items
    }: {
        items: { label: string; onSelect: () => void }[]
    }) => (
        <div>
            {items.map(i => (
                <button
                    key={i.label}
                    type="button"
                    onClick={i.onSelect}>
                    {i.label}
                </button>
            ))}
        </div>
    )
}))
vi.mock('@/components/features/report/useReportFlow', () => ({
    useReportFlow: () => ({ openReport: vi.fn(), reportUi: null })
}))
vi.mock('@/components/features/report/useBlockPicker', () => ({
    useBlockPicker: () => ({ openBlock: vi.fn(), blockUi: null })
}))

import { PostCard } from './PostCard'
import { useNoticeStore } from '@/store/noticeStore'

const post = {
    articleId: 7,
    authorId: 2,
    authorUsername: '서은우',
    imageUrl: 'http://cdn.qa.test/a.png',
    mealDate: '2026-11-28',
    mealTime: '12:00:00',
    restaurantName: null,
    likeCount: 0,
    commentCount: 0,
    likedByMe: false,
    createdAt: '2026-11-28T12:00:00',
    expiresAt: '2026-11-29T12:00:00',
    taggedMemberIds: []
}

afterEach(() => {
    cleanup()
    useNoticeStore.getState().clear()
    hide.mockClear()
    undo.mockClear()
})

describe('홈에서 숨기기', () => {
    it('카드가 사라져도 숨겼다는 안내와 되돌리기가 뜬다', async () => {
        const view = render(
            <MemoryRouter>
                <PostCard post={post} />
            </MemoryRouter>
        )
        fireEvent.click(screen.getByRole('button', { name: '홈에서 숨기기' }))
        view.unmount() // 목록에서 빠진 것처럼
        await act(async () => {})
        expect(hide).toHaveBeenCalledWith({ articleId: 7, hidden: true })
        const s = useNoticeStore.getState()
        expect(s.message).toBe('홈에서 이 글을 숨겼어요.')
        expect(s.action?.label).toBe('되돌리기')
        await act(async () => {
            s.action?.run?.()
        })
        expect(undo).toHaveBeenCalledWith(7)
        expect(useNoticeStore.getState().message).toBe('다시 홈에 보여요.')
    })

    it('숨기기에 실패하면 실패 안내를 띄운다', async () => {
        hide.mockImplementationOnce(() => Promise.reject(new Error('x')))
        render(
            <MemoryRouter>
                <PostCard post={post} />
            </MemoryRouter>
        )
        fireEvent.click(screen.getByRole('button', { name: '홈에서 숨기기' }))
        await act(async () => {})
        expect(useNoticeStore.getState().message).toBe(
            '글을 숨기지 못했어요. 다시 시도해 주세요.'
        )
    })
})
