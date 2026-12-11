import { Fragment } from 'react'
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
    onEdit
}: {
    comments: Comment[]
    // 아직 못 받았거나 못 불러왔으면 null: '· 0' 처럼 없는 것으로 보이지 않게 숫자를 숨긴다(C-UX10)
    totalCommentCount: number | null
    onClickReply: (commentId: number, authorUsername: string) => void
    onDelete: (commentId: number) => void
    onReport?: (commentId: number) => void
    onBlock?: (authorId: number, authorUsername: string) => void
    onEdit?: (commentId: number, content: string) => Promise<unknown>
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
                        {comment?.replies &&
                            comment.replies.length > 0 &&
                            comment.replies.map(reply => (
                                <ReplyCommentItem
                                    key={reply.commentId}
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
                                    onDelete={() => onDelete(reply.commentId)}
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
                                            ? () => onReport(reply.commentId)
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
                            ))}
                        <Separator />
                    </Fragment>
                ))}
            </div>
        </div>
    )
}

const Separator = () => {
    return <div className="border-gray-2 w-app -ml-20 h-0 border-b" />
}
