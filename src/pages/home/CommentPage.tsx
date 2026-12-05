import { useEffect, useRef, useState } from 'react'
import { PostCard, CommentList, ChatInput, TagRequestPanel } from '@/components'
import { useHeader, useBottomNav } from '@/hooks'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
    useCommentArticle,
    useDeleteArticleComment,
    useGetArticle,
    useGetArticleComments,
    useUpdateArticleComment
} from '@/query'
import { findInHomeFeed, type HomeFeedData } from '@/lib/homeFeed'
import { useQueryClient } from '@tanstack/react-query'
import { buildCommentTree } from '@/lib'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError } from '@/components/shared/LoadState'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import { LoadingSkeleton, PostCardSkeleton } from '@/components/shared/Skeleton'
import { MealSuggestionCard } from '@/components/features/home/post/MealSuggestionCard'
import { useMyTagRemoval } from '@/components/features/home/post/TagRequestPanel'
import { useAuthStore } from '@/store'
import { useConfirm } from '@/components/shared/useConfirm'
type TreeComment = ReturnType<typeof buildCommentTree>[number]
export function CommentPage() {
    const { resetHeader, setTitle } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { postId } = useParams()
    const { userId } = useAuthStore()
    const [newMessage, setNewMessage] = useState('')
    const [replyCommentId, setReplyCommentId] = useState<number | null>(null)
    // 글 고치기에서 돌아오면 결과 안내를 띄운다
    const location = useLocation()
    const [toast, setToast] = useState<string | null>(
        (location.state as { toast?: string } | null)?.toast ?? null
    )
    const navigate = useNavigate()
    // 안내는 한 번만. 새로고침·뒤로 가기로 다시 뜨지 않게 기록의 state 를 비운다
    useEffect(() => {
        if ((location.state as { toast?: string } | null)?.toast)
            navigate(location.pathname, { replace: true, state: null })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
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

    const {
        data: commentsData,
        error: commentsError,
        refetch
    } = useGetArticleComments(Number(postId))
    const {
        data: article,
        isLoading: articleLoading,
        error: articleError,
        refetch: refetchArticle
    } = useGetArticle(Number(postId))
    // 지워진 글(404)에 빈 화면과 댓글 입력칸만 남던 것을 막는다(CE-15).
    const articleGone = apiErrorOf(articleError).status === 404
    // 단건 조회 응답에는 태그 목록이 없어 피드 캐시에 있으면 그 값을 쓴다.
    const cache = useQueryClient()
    const feedTags =
        findInHomeFeed(
            cache.getQueryData<HomeFeedData>(['homeArticles']),
            Number(postId)
        )?.taggedMemberIds ?? []
    const [comments, setComments] = useState<TreeComment[]>([])
    const [totalCommentCount, setTotalCommentCount] = useState(0)
    useEffect(() => {
        if (commentsData) {
            setComments(buildCommentTree(commentsData))
            // 지운 댓글 자리는 세지 않는다(서버 comment_count 와 같게)
            setTotalCommentCount(commentsData.filter(c => !c.deleted).length)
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
    const { ask, dialog: confirmDialog } = useConfirm()
    const handleDeleteComment = async (commentId: number) => {
        if (isDeleting) return
        const ok = await ask({
            title: '댓글을 삭제할까요?',
            description: '삭제한 댓글은 되돌릴 수 없어요.',
            confirmText: '삭제하기',
            danger: true
        })
        if (!ok) return
        deleteComment({ commentId })
    }

    const { mutateAsync: updateComment } = useUpdateArticleComment(
        Number(postId)
    )
    const handleEditComment = (commentId: number, content: string) =>
        updateComment({ commentId, content }).catch(e => {
            const status = apiErrorOf(e).status
            setToast(
                status === 404
                    ? '이미 지워진 댓글이에요.'
                    : '댓글을 고치지 못했어요. 다시 시도해 주세요.'
            )
            if (status === 404) refetch()
            throw e
        })

    // 댓글 신고 안내는 아래 입력칸에 가리지 않게 위 토스트로 띄운다
    const { openReport, reportUi } = useReportFlow(setToast)

    // 내가 수락한 태그면 ⋯ 메뉴에 "태그에서 나 빼기"를 둔다
    const removeMyTag = useMyTagRemoval(
        article?.articleId ?? 0,
        article?.authorId ?? 0,
        setToast,
        ask
    )

    const handleReply = (commentId: number, authorUsername: string) => {
        setReplyCommentId(commentId)
        setNewMessage(`@${authorUsername} `)
    }

    return (
        <div className="flex flex-col gap-32 pt-16">
            {articleLoading && (
                <LoadingSkeleton text="게시물을 불러오는 중…">
                    <PostCardSkeleton />
                </LoadingSkeleton>
            )}
            {articleGone && (
                <div className="flex flex-col items-center gap-12 py-40 text-center">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-6">
                        게시물을 찾을 수 없어요. 삭제됐을 수 있어요.
                    </p>
                    <Link
                        to="/"
                        className="rounded-12 text-body2-semibold text-gray-7 flex min-h-44 items-center bg-white px-16">
                        홈으로 가기
                    </Link>
                </div>
            )}
            {articleError && !articleGone && !article && (
                <LoadError
                    text="게시물을 불러오지 못했어요."
                    onRetry={() => refetchArticle()}
                />
            )}
            {/* 게시물과 글쓴이·태그된 사람이 볼 카드. 사이 12, 댓글과는 32(시니어 디자인 검토 C-POST1) */}
            {article && !articleGone && (
                <div className="flex flex-col gap-12">
                    <PostCard
                        post={{
                            ...article,
                            restaurantName: article.restaurant?.label ?? null,
                            taggedMemberIds: article.taggedMemberIds ?? feedTags
                        }}
                        isComment={true}
                        onRemoveMyTag={removeMyTag}
                    />
                    {/* 태그 수락 대기 안내(글쓴이)·수락 거절 카드(태그된 사람) */}
                    <TagRequestPanel
                        articleId={article.articleId}
                        authorId={article.authorId}
                        authorUsername={article.authorUsername}
                    />
                    {/* 사진 인식 메뉴 후보 고르기. 글쓴이만 본다. 글 수정은 ⋯ 메뉴의 수정하기 */}
                    {Number(userId) === article.authorId && (
                        <MealSuggestionCard
                            articleId={article.articleId}
                            onError={setToast}
                        />
                    )}
                </div>
            )}
            {/* 댓글 영역 */}
            {!articleGone && (
                <>
                    <section
                        aria-label="댓글 목록"
                        className="flex flex-col gap-20">
                        <CommentList
                            comments={comments}
                            totalCommentCount={totalCommentCount}
                            onClickReply={handleReply}
                            onDelete={handleDeleteComment}
                            onEdit={handleEditComment}
                            onReport={commentId =>
                                openReport({ type: 'COMMENT', id: commentId })
                            }
                        />
                        {commentsError && !commentsData ? (
                            <LoadError
                                text="댓글을 불러오지 못했어요."
                                onRetry={() => refetch()}
                                className="py-0"
                            />
                        ) : (
                            commentsData &&
                            commentsData.length === 0 && (
                                <p className="text-body2-medium text-gray-5 text-center">
                                    아직 댓글이 없어요. 첫 댓글을 남겨 보세요.
                                </p>
                            )
                        )}
                    </section>
                    <ChatInput
                        newMessage={newMessage}
                        setNewMessage={setNewMessage}
                        handleKeyPress={handleKeyPress}
                        handleSendMessage={handleSendMessage}
                    />
                </>
            )}
            {reportUi}
            {confirmDialog}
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
            className={`w-app fixed top-68 left-1/2 z-50 -translate-x-1/2 px-20 transition-opacity duration-300 ${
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
