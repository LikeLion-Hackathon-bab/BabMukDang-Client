// C-GP2: 댓글·답글 알림(/post/1?comment=72)이 그 댓글을 찾을 수 있게 댓글마다 id 를 두고,
// 알림으로 연 댓글만 표시한다.
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 댓글 칸 자체는 다른 시험(CommentItem.regress)이 본다. 여기서는 감싸는 자리만 본다
vi.mock('@/components', () => ({
    CommentItem: ({ comment }: { comment: string }) => <p>{comment}</p>,
    ReplyCommentItem: ({ comment }: { comment: string }) => <p>{comment}</p>
}))

import { CommentList, commentAnchorId } from './CommentList'

const c = (commentId: number, parentCommentId: number | null = null) => ({
    commentId,
    authorId: 2,
    authorUsername: '최서연',
    parentCommentId,
    content: `댓글 ${commentId}`,
    createdAt: '2026-11-29T12:00:00'
})

afterEach(cleanup)

describe('CommentList 알림 댓글 자리(C-GP2)', () => {
    it('댓글과 답글마다 id 가 있고 알림으로 연 것만 표시한다', () => {
        const { container } = render(
            <CommentList
                comments={[{ ...c(72), replies: [c(73, 72)] }, c(80)]}
                totalCommentCount={3}
                onClickReply={vi.fn()}
                onDelete={vi.fn()}
                highlightId={73}
            />
        )
        for (const id of [72, 73, 80])
            expect(
                container.querySelector(`#${commentAnchorId(id)}`)
            ).toBeTruthy()
        const marked = container.querySelectorAll('[data-highlight]')
        expect(marked).toHaveLength(1)
        expect(marked[0].id).toBe(commentAnchorId(73))
    })

    it('알림으로 열지 않았으면 표시가 없다', () => {
        const { container } = render(
            <CommentList
                comments={[c(72)]}
                totalCommentCount={1}
                onClickReply={vi.fn()}
                onDelete={vi.fn()}
            />
        )
        expect(container.querySelectorAll('[data-highlight]')).toHaveLength(0)
    })
})
