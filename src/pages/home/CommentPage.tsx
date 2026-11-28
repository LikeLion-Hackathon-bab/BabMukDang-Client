import { useEffect, useRef, useState } from 'react'
import { PostCard, CommentList, ChatInput } from '@/components'
import { useHeader, useBottomNav } from '@/hooks'
import { useParams } from 'react-router-dom'
import {
    useCommentArticle,
    useDeleteArticleComment,
    useGetArticle,
    useGetArticleComments
} from '@/query'
import { PageArticleSummaryResponse } from '@/apis/dto'
import { useQueryClient } from '@tanstack/react-query'
import { buildCommentTree } from '@/lib'
type TreeComment = ReturnType<typeof buildCommentTree>[number]
export function CommentPage() {
    const { resetHeader, setTitle } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { postId } = useParams()
    const [newMessage, setNewMessage] = useState('')
    const [replyCommentId, setReplyCommentId] = useState<number | null>(null)
    const [toast, setToast] = useState<string | null>(null)
    const { mutate: sendMessage, isPending: isSending } = useCommentArticle(
        () => {
            refetch()
        },
        () => {
            setToast('댓글을 남기지 못했어요. 잠시 후 다시 시도해 주세요.')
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
        // 한글 조합 중 Enter는 조합 확정용이라 보내지 않는다(마지막 글자가 한 번 더 전송되는 문제).
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter') {
            handleSendMessage()
        }
    }

    const { data: commentsData, refetch } = useGetArticleComments(
        Number(postId)
    )
    const { data: article } = useGetArticle(Number(postId))
    // 단건 조회 응답에는 태그 목록이 없어 피드 캐시에 있으면 그 값을 쓴다.
    const cache = useQueryClient()
    const feedTags =
        cache
            .getQueryData<PageArticleSummaryResponse>(['homeArticles'])
            ?.content.find(item => item.articleId === Number(postId))
            ?.taggedMemberIds ?? []
    const [comments, setComments] = useState<TreeComment[]>([])
    const [totalCommentCount, setTotalCommentCount] = useState(0)
    useEffect(() => {
        if (commentsData) {
            setComments(buildCommentTree(commentsData))
            setTotalCommentCount(commentsData.length)
        }
    }, [commentsData])
    const handleSendMessage = () => {
        const content = newMessage.trim()
        if (!content || isSending) return
        const draft = { text: newMessage, replyCommentId }
        sendMessage(
            {
                articleId: Number(postId),
                comment: {
                    content,
                    parentCommentId: replyCommentId ?? undefined
                }
            },
            {
                // 실패하면 쓰던 글과 답글 대상을 되돌린다. 그 사이 새로 쓰기 시작했다면 덮어쓰지 않는다.
                onError: () => {
                    setNewMessage(current => (current ? current : draft.text))
                    setReplyCommentId(current =>
                        current === null ? draft.replyCommentId : current
                    )
                }
            }
        )
        setNewMessage('')
        setReplyCommentId(null)
    }

    const { mutate: deleteComment, isPending: isDeleting } =
        useDeleteArticleComment(
            () => {
                refetch()
            },
            () => setToast('댓글을 삭제하지 못했어요. 다시 시도해 주세요.')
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
                        taggedMemberIds: article.taggedMemberIds ?? feedTags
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
            <CommentToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}

// 댓글 입력창이 화면 아래에 있어 공용 ActionToast(하단 고정)가 입력창과 되돌린 글을 가린다.
// 같은 모양으로 헤더 바로 아래에 띄운다.
function CommentToast({
    message,
    onClose
}: {
    message: string | null
    onClose: () => void
}) {
    // 부모가 다시 그려져도 타이머가 초기화되지 않게 최신 onClose만 ref로 본다.
    const closeRef = useRef(onClose)
    closeRef.current = onClose
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(() => closeRef.current(), 3000)
        return () => clearTimeout(timer)
    }, [message])
    return (
        <div
            role="status"
            aria-live="polite"
            className={`fixed top-68 left-1/2 z-50 w-full -translate-x-1/2 px-20 transition-opacity duration-300 ${
                message ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}>
            {message && (
                <div className="text-14 rounded-12 flex items-center justify-center bg-black/80 px-16 py-21 text-center text-white shadow-lg">
                    {message}
                </div>
            )}
        </div>
    )
}
