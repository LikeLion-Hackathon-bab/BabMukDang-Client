import { useEffect, useRef, useState } from 'react'
import { PostCard, CommentList, TagRequestPanel } from '@/components'
import { CommentInput } from '@/components/features/home/comment/CommentInput'
import { commentAnchorId } from '@/components/features/home/comment/CommentList'
import { useHeader, useBottomNav } from '@/hooks'
import {
    Link,
    useLocation,
    useNavigate,
    useParams,
    useSearchParams
} from 'react-router-dom'
import {
    useCommentArticle,
    useDeleteArticleComment,
    useGetArticle,
    useGetArticleComments,
    useUpdateArticleComment
} from '@/query'
import { findInHomeFeed, type HomeFeedData } from '@/lib/homeFeed'
import { useQueryClient } from '@tanstack/react-query'
import {
    HiddenArticleNotice,
    useIsMyHiddenArticle
} from '@/components/features/home/post/HiddenArticleNotice'
import { buildCommentTree } from '@/lib'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError } from '@/components/shared/LoadState'
import { buttonClass } from '@/components/shared/buttonStyle'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import { useBlockPicker } from '@/components/features/report/useBlockPicker'
import { LoadingSkeleton, PostCardSkeleton } from '@/components/shared/Skeleton'
import { MealSuggestionCard } from '@/components/features/home/post/MealSuggestionCard'
import { useMyTagRemoval } from '@/components/features/home/post/TagRequestPanel'
import { useAuthStore } from '@/store'
import { useConfirm } from '@/components/shared/useConfirm'
import { ActionToast } from '@/components/features/profile/ActionToast'
type TreeComment = ReturnType<typeof buildCommentTree>[number]
const commentIdParam = (raw: string | null) =>
    raw && /^[1-9]\d{0,17}$/.test(raw) ? Number(raw) : null
export function CommentPage() {
    const { resetHeader, setTitle } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { postId } = useParams()
    const { userId } = useAuthStore()
    const [newMessage, setNewMessage] = useState('')
    // 답글 대상. 이름은 입력칸 위 "OO님에게 답글 다는 중" 표시에 쓴다(AX-02)
    const [replyTarget, setReplyTarget] = useState<{
        commentId: number
        name: string
    } | null>(null)
    const inputRef = useRef<HTMLInputElement>(null)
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
    // 새 댓글이 목록에 보일 때까지 "보내는 중"을 유지한다(FL-07). onSuccess 가 돌려준 약속을 기다린다
    const { mutate: sendMessage, isPending: isSending } = useCommentArticle(
        () => refetch(),
        () => {
            setToast('댓글을 남기지 못했어요. 잠시 후 다시 시도해 주세요.')
        }
    )
    useEffect(() => {
        // 머리 제목 '게시물'은 시안(1165:22337) 문구라 둔다. 본문 안내만 '밥 인증'으로 쓴다
        setTitle('게시물')
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])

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
    // 운영자가 숨긴 내 글이면 "없는 글" 대신 숨김 안내와 이의 제기 길을 준다(C-UX2)
    const myHidden = useIsMyHiddenArticle(articleError, Number(postId))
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
    // 댓글·답글 알림은 /post/1?comment=72 로 온다. 그 댓글로 내려가 잠깐 표시한다(C-GP2).
    // 지워졌거나 차단으로 안 보이는 댓글이면 이유를 알린다. 한 주소에 한 번만 한다
    const [searchParams] = useSearchParams()
    const linkedComment = commentIdParam(searchParams.get('comment'))
    const [highlightId, setHighlightId] = useState<number | null>(null)
    const handledLink = useRef<number | null>(null)
    useEffect(() => {
        // 글 카드를 받기 전에 내려가면 카드가 그려지며 댓글이 화면 밖으로 밀린다. 글을 받은 뒤(실패 포함) 한다
        if (!linkedComment || !commentsData || articleLoading) return
        if (handledLink.current === linkedComment) return
        handledLink.current = linkedComment
        const target = commentsData.find(c => c.commentId === linkedComment)
        if (!target || target.deleted) {
            setToast('알림의 댓글을 찾을 수 없어요. 지워졌을 수 있어요.')
            return
        }
        setHighlightId(linkedComment)
    }, [linkedComment, commentsData, articleLoading])
    useEffect(() => {
        if (highlightId === null) return
        const el = document.getElementById(commentAnchorId(highlightId))
        el?.scrollIntoView({ block: 'center' })
        el?.focus({ preventScroll: true })
        const timer = window.setTimeout(() => setHighlightId(null), 2500)
        return () => window.clearTimeout(timer)
    }, [highlightId])
    // 보내는 동안 글은 입력칸에 남겨 두고(잠금) 성공하면 비운다. 실패하면 글과 답글 대상이 그대로 남아
    // 다시 보내면 된다. 그래서 보내는 중에 쓴 두 번째 댓글이 조용히 버려지는 일이 없다(FL-07).
    const handleSendMessage = () => {
        const content = newMessage.trim()
        if (!content || isSending) return
        sendMessage(
            {
                articleId: Number(postId),
                comment: {
                    content,
                    parentCommentId: replyTarget?.commentId ?? undefined
                }
            },
            {
                onSuccess: () => {
                    setNewMessage('')
                    setReplyTarget(null)
                }
            }
        )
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
    // 댓글 쓴 사람 차단(E-06). 차단하면 서로의 댓글이 빠지므로 댓글을 다시 받는다
    const { openBlock, blockUi } = useBlockPicker({
        notify: setToast,
        onBlocked: () => refetch()
    })

    // 내가 수락한 태그면 ⋯ 메뉴에 "태그에서 나 빼기"를 둔다
    const removeMyTag = useMyTagRemoval(
        article?.articleId ?? 0,
        article?.authorId ?? 0,
        setToast,
        ask
    )

    // 답글을 누르면 입력칸으로 초점을 옮겨 키보드가 바로 올라오게 한다(AX-02).
    // iOS 는 사용자 동작 안에서 바로 focus() 해야 키보드가 열리므로 여기서 부른다.
    const handleReply = (commentId: number, authorUsername: string) => {
        if (isSending) return
        setReplyTarget({ commentId, name: authorUsername })
        setNewMessage(`@${authorUsername} `)
        inputRef.current?.focus()
    }
    const cancelReply = () => {
        const mention = replyTarget ? `@${replyTarget.name} ` : ''
        setReplyTarget(null)
        // 넣어 준 '@이름 '만 남아 있으면 같이 지운다. 직접 쓴 글은 그대로 둔다
        setNewMessage(current =>
            mention && current.startsWith(mention)
                ? current.slice(mention.length)
                : current
        )
        inputRef.current?.focus()
    }
    // 답글 이름을 넣은 뒤 글자 칸 끝으로 커서를 옮긴다
    useEffect(() => {
        const el = inputRef.current
        if (!replyTarget || !el || document.activeElement !== el) return
        el.setSelectionRange(el.value.length, el.value.length)
    }, [replyTarget])

    return (
        <div className="flex flex-col gap-32 pt-16">
            {articleLoading && (
                <LoadingSkeleton text="밥 인증을 불러오는 중…">
                    <PostCardSkeleton />
                </LoadingSkeleton>
            )}
            {myHidden && <HiddenArticleNotice articleId={Number(postId)} />}
            {articleGone && !myHidden && (
                <div className="flex flex-col items-center gap-12 py-40 text-center">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-6">
                        밥 인증을 찾을 수 없어요. 삭제됐거나 운영정책에 따라
                        숨겨졌을 수 있어요.
                    </p>
                    {/* 숨김 안내(HiddenArticleNotice)의 홈 버튼과 같은 모양 */}
                    <Link
                        to="/"
                        className={buttonClass({ color: 'weak' })}>
                        홈으로 가기
                    </Link>
                </div>
            )}
            {articleError && !articleGone && !article && (
                <LoadError
                    text="밥 인증을 불러오지 못했어요."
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
                            onBlock={(memberId, name) =>
                                openBlock({ memberId, name })
                            }
                            highlightId={highlightId}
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
                    <CommentInput
                        inputRef={inputRef}
                        value={newMessage}
                        onChange={setNewMessage}
                        onSubmit={handleSendMessage}
                        sending={isSending}
                        replyTo={replyTarget?.name ?? null}
                        onCancelReply={cancelReply}
                    />
                </>
            )}
            {reportUi}
            {blockUi}
            {confirmDialog}
            {/* 댓글 입력창이 화면 아래에 있어 아래 토스트 자리는 입력창과 되돌린 글을 가린다. 머리 바로 아래에 띄운다 */}
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
                placement="top"
            />
        </div>
    )
}
