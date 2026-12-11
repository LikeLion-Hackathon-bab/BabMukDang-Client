import { Fragment, type ReactNode } from 'react'
import { CommentItem, ReplyCommentItem } from '@/components'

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

export function CommentList({
    comments,
    totalCommentCount,
    onClickReply,
    onDelete,
    onReport,
    onBlock,
    onEdit,
    highlightId = null
}: {
    comments: Comment[]
    // 아직 못 받았거나 못 불러왔으면 null: '· 0' 처럼 없는 것으로 보이지 않게 숫자를 숨긴다(C-UX10)
    totalCommentCount: number | null
    onClickReply: (commentId: number, authorUsername: string) => void
    onDelete: (commentId: number) => void
    onReport?: (commentId: number) => void
    onBlock?: (authorId: number, authorUsername: string) => void
    onEdit?: (commentId: number, content: string) => Promise<unknown>
    // 알림으로 연 댓글(/post/1?comment=72). 잠깐 배경색으로 표시한다(C-GP2)
    highlightId?: number | null
}) {
    return (
        <div className="flex flex-col gap-20">
            <div className="flex flex-row items-center gap-4">
                <span className="text-title2-semibold text-gray-5">댓글</span>
                {totalCommentCount !== null && (
                    <span className="text-body2-medium text-gray-5">
                        · {totalCommentCount}
                    </span>
                )}
            </div>
            <div className="flex flex-col gap-15">
                {comments.map(comment => (
                    <Fragment key={comment.commentId}>
                        <CommentAnchor
                            commentId={comment.commentId}
                            highlight={highlightId === comment.commentId}>
                            <CommentItem
                                profileImageUrl={comment?.profileImageUrl}
                                commentAuthorName={comment.authorUsername}
                                comment={comment.content}
                                createdAt={comment.createdAt}
                                authorId={comment.authorId}
                                onClickReply={() =>
                                    onClickReply(
                                        comment.commentId,
                                        comment.authorUsername
                                    )
                                }
                                onDelete={() => onDelete(comment.commentId)}
                                editedAt={comment.editedAt}
                                deleted={comment.deleted}
                                onEdit={
                                    onEdit
                                        ? content =>
                                              onEdit(comment.commentId, content)
                                        : undefined
                                }
                                onReport={
                                    onReport
                                        ? () => onReport(comment.commentId)
                                        : undefined
                                }
                                onBlock={
                                    onBlock
                                        ? () =>
                                              onBlock(
                                                  comment.authorId,
                                                  comment.authorUsername
                                              )
                                        : undefined
                                }
                            />
                        </CommentAnchor>
                        {comment?.replies &&
                            comment.replies.length > 0 &&
                            comment.replies.map(reply => (
                                <CommentAnchor
                                    key={reply.commentId}
                                    commentId={reply.commentId}
                                    highlight={highlightId === reply.commentId}>
                                    <ReplyCommentItem
                                        profileImageUrl={reply?.profileImageUrl}
                                        commentAuthorName={reply.authorUsername}
                                        comment={reply.content}
                                        createdAt={reply.createdAt}
                                        authorId={reply.authorId}
                                        onClickReply={() =>
                                            onClickReply(
                                                reply.commentId,
                                                reply.authorUsername
                                            )
                                        }
                                        onDelete={() =>
                                            onDelete(reply.commentId)
                                        }
                                        editedAt={reply.editedAt}
                                        deleted={reply.deleted}
                                        onEdit={
                                            onEdit
                                                ? content =>
                                                      onEdit(
                                                          reply.commentId,
                                                          content
                                                      )
                                                : undefined
                                        }
                                        onReport={
                                            onReport
                                                ? () =>
                                                      onReport(reply.commentId)
                                                : undefined
                                        }
                                        onBlock={
                                            onBlock
                                                ? () =>
                                                      onBlock(
                                                          reply.authorId,
                                                          reply.authorUsername
                                                      )
                                                : undefined
                                        }
                                    />
                                </CommentAnchor>
                            ))}
                        <Separator />
                    </Fragment>
                ))}
            </div>
        </div>
    )
}

// 알림이 가리키는 댓글로 스크롤할 수 있게 댓글마다 id 를 둔다(comment-72)
export const commentAnchorId = (commentId: number) => `comment-${commentId}`

function CommentAnchor({
    commentId,
    highlight,
    children
}: {
    commentId: number
    highlight: boolean
    children: ReactNode
}) {
    return (
        <div
            id={commentAnchorId(commentId)}
            tabIndex={-1}
            // 스크립트로만 초점을 옮기는 칸이라 키보드 테두리는 그리지 않는다(배경색으로 표시)
            data-focus-ring="parent"
            data-highlight={highlight || undefined}
            className={`rounded-8 -mx-8 scroll-mt-80 px-8 transition-colors duration-700 ${
                highlight ? 'bg-primary-100' : ''
            }`}>
            {children}
        </div>
    )
}

const Separator = () => {
    return <div className="border-gray-2 w-app -ml-20 h-0 border-b" />
}
