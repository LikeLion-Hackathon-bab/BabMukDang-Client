import { CommentResponse } from '@/apis/dto'

interface Comment {
    commentId: number
    authorId: number
    authorUsername: string
    parentCommentId: number | null
    content: string
    createdAt: string
    profileImageUrl?: string
    editedAt?: string | null
    deleted?: boolean
    replies?: Comment[] // 트리 변환 후에만 생김
}

// 댓글 목록을 "최상위 댓글 + 그 아래 답글" 두 층으로 묶는다.
// 화면은 두 층만 그리므로 받은 댓글은 하나도 빠짐없이 어딘가에 들어가야 개수(댓글 · N)와 목록이 맞는다(FL-08).
// - parentCommentId 가 null·undefined·0 이면 최상위
// - 답글의 답글은 맨 위 조상 댓글 아래에 둔다
// - 부모가 응답에 없으면(차단·삭제로 빠짐) 최상위로 올린다
export function buildCommentTree(comments: CommentResponse[]) {
    const map: Record<number, Comment> = {}
    const roots: Comment[] = []

    comments.forEach(comment => {
        map[comment.commentId] = { ...comment, replies: [] }
    })

    const parentOf = (c: { parentCommentId?: number | null }) =>
        c.parentCommentId ? map[c.parentCommentId] : undefined

    // 맨 위 조상을 찾는다. 서버 자료가 순환하면(있어선 안 되지만) 자기 자신을 최상위로 둔다.
    const rootOf = (c: Comment) => {
        const seen = new Set<number>([c.commentId])
        let cur = c
        let parent = parentOf(cur)
        while (parent) {
            if (seen.has(parent.commentId)) return c
            seen.add(parent.commentId)
            cur = parent
            parent = parentOf(cur)
        }
        return cur
    }

    comments.forEach(comment => {
        const node = map[comment.commentId]
        const root = rootOf(node)
        if (root === node) roots.push(node)
        else root.replies?.push(node)
    })

    return roots
}
