import { useEffect, useRef, useState } from 'react'
import { PostCard, CommentList, ChatInput } from '@/components'
import { useHeader, useBottomNav } from '@/hooks'
import { useLocation, useParams } from 'react-router-dom'
import {
    useCommentArticle,
    useDeleteArticleComment,
    useGetArticle,
    useGetArticleComments
} from '@/query'
import { CommentResponse } from '@/apis/dto'
import { buildCommentTree } from '@/lib'
type TreeComment = ReturnType<typeof buildCommentTree>[number]
export function CommentPage() {
    const { resetHeader, setTitle } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { postId } = useParams()
    const [newMessage, setNewMessage] = useState('')
    const [replyCommentId, setReplyCommentId] = useState<number | null>(null)
    const { mutate: sendMessage } = useCommentArticle(
        () => {
            refetch()
        },
        e => {
            console.log('error', e)
        }
    )
    useEffect(() => {
        setTitle('게시물')
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])

    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            handleSendMessage()
        }
    }

    const {
        data: commentsData,
        error,
        refetch
    } = useGetArticleComments(Number(postId))
    const { data: article } = useGetArticle(Number(postId))
    const [comments, setComments] = useState<TreeComment[]>([])
    const [totalCommentCount, setTotalCommentCount] = useState(0)
    useEffect(() => {
        if (commentsData) {
            setComments(buildCommentTree(commentsData))
            setTotalCommentCount(commentsData.length)
        }
    }, [commentsData])
    const handleSendMessage = () => {
        sendMessage({
            articleId: Number(postId),
            comment: {
                content: newMessage,
                parentCommentId: replyCommentId ?? undefined
            }
        })
        setNewMessage('')
        setReplyCommentId(null)
        refetch()
    }

    const { mutate: deleteComment, isPending: isDeleting } =
        useDeleteArticleComment(
            () => {
                refetch()
            },
            () => window.alert('댓글을 삭제하지 못했어요. 다시 시도해 주세요.')
        )
    const handleDeleteComment = (commentId: number) => {
        if (isDeleting) return
        if (!window.confirm('댓글을 삭제할까요?')) return
        deleteComment({ commentId })
    }

    const handleReply = (commentId: number, authorUsername: string) => {
        setReplyCommentId(commentId)
        setNewMessage(`@${authorUsername} `)
    }

    return (
        <div className="flex flex-col gap-48 pt-16">
            {article && (
                <PostCard
                    post={{
                        ...article,
                        mealTime: String(article.mealTime),
                        restaurantName: article.restaurant?.placeName ?? null,
                        // 단건 조회 응답에는 태그 목록이 없다.
                        taggedMemberIds: []
                    }}
                    isComment={true}
                />
            )}
            {/* 댓글 영역 */}
            <CommentList
                comments={comments}
                totalCommentCount={totalCommentCount}
                onClickReply={handleReply}
                onDelete={handleDeleteComment}
            />
            <ChatInput
                newMessage={newMessage}
                setNewMessage={setNewMessage}
                handleKeyPress={handleKeyPress}
                handleSendMessage={handleSendMessage}
            />
        </div>
    )
}
