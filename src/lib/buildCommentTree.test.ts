import { describe, expect, it } from 'vitest'
import { buildCommentTree } from './buildCommentTree'
import type { CommentResponse } from '@/apis/dto'

const c = (commentId: number, parentCommentId: unknown): CommentResponse =>
    ({
        commentId,
        authorId: 1,
        authorUsername: 'a',
        parentCommentId,
        content: `c${commentId}`,
        createdAt: '2026-11-28T12:00:00'
    }) as CommentResponse

const count = (tree: ReturnType<typeof buildCommentTree>) =>
    tree.reduce((n, r) => n + 1 + (r.replies?.length ?? 0), 0)

describe('buildCommentTree (FL-08)', () => {
    it('null·undefined·0 부모는 최상위로 둔다', () => {
        const tree = buildCommentTree([c(1, null), c(2, undefined), c(3, 0)])
        expect(tree.map(r => r.commentId)).toEqual([1, 2, 3])
    })

    it('부모가 응답에 없으면 버리지 않고 최상위로 올린다', () => {
        const tree = buildCommentTree([c(1, null), c(2, 99)])
        expect(tree.map(r => r.commentId)).toEqual([1, 2])
    })

    it('답글의 답글은 맨 위 조상 아래에 둔다', () => {
        const tree = buildCommentTree([c(1, null), c(2, 1), c(3, 2)])
        expect(tree).toHaveLength(1)
        expect(tree[0].replies?.map(r => r.commentId)).toEqual([2, 3])
    })

    it('받은 댓글 수와 목록 수가 항상 같다(순환 자료 포함)', () => {
        const input = [c(1, null), c(2, 1), c(3, 99), c(4, 0), c(5, 6), c(6, 5)]
        expect(count(buildCommentTree(input))).toBe(input.length)
    })
})
