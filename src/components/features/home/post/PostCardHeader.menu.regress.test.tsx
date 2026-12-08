// C-POST1: 글 수정은 ⋯ 메뉴의 "수정하기"(글쓴이만), 수락한 태그 풀기는 남의 글 ⋯ 메뉴의 "태그에서 나 빼기".
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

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
let me = '1'
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: me }) }))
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
const block = vi.hoisted(() => ({ open: vi.fn() }))
vi.mock('@/components/features/report/useReportFlow', () => ({
    useReportFlow: () => ({ openReport: vi.fn(), reportUi: null })
}))
vi.mock('@/components/features/report/useBlockPicker', () => ({
    useBlockPicker: () => ({ openBlock: block.open, blockUi: null })
}))

import { PostCard } from './PostCard'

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

afterEach(cleanup)

const view = (onRemoveMyTag?: () => void) =>
    render(
        <MemoryRouter initialEntries={['/post/7']}>
            <Routes>
                <Route
                    path="/post/7"
                    element={
                        <PostCard
                            post={post}
                            onRemoveMyTag={onRemoveMyTag}
                        />
                    }
                />
                <Route
                    path="/post/7/edit"
                    element={<p>수정 화면</p>}
                />
            </Routes>
        </MemoryRouter>
    )

describe('게시물 ⋯ 메뉴', () => {
    it('글쓴이는 맨 위 수정하기로 수정 화면에 간다', () => {
        me = '2'
        view()
        const labels = screen
            .getAllByRole('button')
            .map(b => b.textContent)
            .slice(0, 3)
        expect(labels).toEqual(['수정하기', '나만 보기로 바꾸기', '삭제하기'])
        fireEvent.click(screen.getByRole('button', { name: '수정하기' }))
        expect(screen.getByText('수정 화면')).toBeTruthy()
    })

    it('남의 글에는 수정하기가 없고, 수락한 태그가 있으면 태그에서 나 빼기가 신고 앞에 있다', () => {
        me = '3'
        const remove = vi.fn()
        view(remove)
        const labels = screen
            .getAllByRole('button')
            .map(b => b.textContent)
            .slice(0, 3)
        expect(labels).toEqual([
            '홈에서 숨기기',
            '태그에서 나 빼기',
            '신고하기'
        ])
        fireEvent.click(
            screen.getByRole('button', { name: '태그에서 나 빼기' })
        )
        expect(remove).toHaveBeenCalledOnce()
        cleanup()
        view()
        expect(
            screen.queryByRole('button', { name: '태그에서 나 빼기' })
        ).toBeNull()
    })

    it('남의 글은 신고 다음에 ○○님 차단하기가 있다(E-06)', () => {
        me = '3'
        view()
        fireEvent.click(
            screen.getByRole('button', { name: '서은우님 차단하기' })
        )
        expect(block.open).toHaveBeenCalledWith({
            memberId: 2,
            name: '서은우'
        })
    })
})

describe('게시물 글쓴이 이름(F78)', () => {
    it('남의 글은 이름을 누르면 그 사람 밥그릇 주소로 간다', () => {
        me = '3'
        view()
        const link = screen.getByRole('link', { name: '서은우 프로필 보기' })
        expect(link.getAttribute('href')).toBe('/friend-profile?memberId=2')
    })

    it('내 글은 내 밥그릇으로 간다', () => {
        me = '2'
        view()
        const link = screen.getByRole('link', { name: '서은우 프로필 보기' })
        expect(link.getAttribute('href')).toBe('/profile')
    })
})
