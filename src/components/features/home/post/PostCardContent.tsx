import { CommentIcon, HeartFilledIcon, HeartWhiteIcon } from '@/assets/icons'
import { useLikeArticle } from '@/query'
import { useEffect, useState } from 'react'
import { ActionToast } from '@/components/features/profile/ActionToast'
import { useNavigate } from 'react-router-dom'
import { COLORS } from '@/constants/colors'
import { toMealTimeLabel } from '@/constants/post'
import { LikePostResponse } from '@/apis/dto'
import { PhotoImg } from '@/components/shared/PhotoImg'

export const PostCardContent = ({
    postImageUrl,
    postId,
    isComment,
    mealTime,
    likedByMe,
    likeCount,
    priority = false,
    deferImage = false,
    onImageSettled
}: {
    postImageUrl: string
    postId: number
    isComment?: boolean
    mealTime: unknown
    likedByMe: boolean
    likeCount: number
    // 시안 댓글 버튼은 숫자 없이 아이콘만이라 지금은 쓰지 않는다.
    commentCount: number
    // 첫 화면에 바로 보이는 사진이면 늦게 불러오지 않고 먼저 받는다(PF-06, 홈 첫 카드·글 상세)
    priority?: boolean
    // 첫 카드 사진이 다 올 때까지 이 사진은 받지 않는다(C-PF7, 홈 2번째 카드부터). 그동안 회색 자리만 보인다
    deferImage?: boolean
    // 사진을 다 받았거나 못 받았을 때(홈 첫 카드가 뒤 카드 사진을 풀어 준다)
    onImageSettled?: () => void
}) => {
    const [isLiked, setIsLiked] = useState(likedByMe)
    const [currentLikeCount, setCurrentLikeCount] = useState(likeCount)
    // 목록을 다시 불러와 서버 값이 바뀌면 화면 값도 맞춘다(12번 D-F2)
    useEffect(() => {
        setIsLiked(likedByMe)
    }, [likedByMe])
    useEffect(() => {
        setCurrentLikeCount(likeCount)
    }, [likeCount])
    // 좋아요가 된 순간에만 하트를 한 번 튀게 한다. 끝나면 끄므로 나중에 목록을 다시 받아도 튀지 않는다
    const [likePop, setLikePop] = useState(false)
    const onSuccess = (data: LikePostResponse) => {
        if (data.liked && !isLiked) setLikePop(true)
        setIsLiked(data.liked)
        setCurrentLikeCount(data.likeCount)
    }
    const [likeError, setLikeError] = useState<string | null>(null)
    const onError = () => {
        // 실패하면 서버 상태를 모르므로 화면 값은 바꾸지 않고, 눌린 게 무시된 것처럼 보이지 않게 알린다(CE-20).
        setLikeError('좋아요를 반영하지 못했어요. 다시 눌러 주세요.')
    }
    const { mutate: likeArticle, isPending: isLikePending } = useLikeArticle(
        onSuccess,
        onError
    )
    const onClickLike = () => {
        if (isLikePending) return
        setLikeError(null)
        likeArticle({ articleId: postId, like: !isLiked })
    }

    const mealLabel = toMealTimeLabel(mealTime)
    const navigate = useNavigate()
    const onClickComment = () => {
        navigate(`/post/${postId}`)
    }
    return (
        <div className="w-app bg-gray-2 relative -ml-20 aspect-square">
            {isComment ? (
                <PhotoImg
                    loading={priority ? 'eager' : 'lazy'}
                    fetchPriority={priority ? 'high' : 'auto'}
                    decoding="async"
                    src={postImageUrl}
                    alt="밥 인증 사진"
                    onLoad={onImageSettled}
                    onError={onImageSettled}
                    className="h-full w-full object-cover"
                />
            ) : (
                // 화면 폭 전체 사진이라 작아지는 누름 반응을 끈다(main.css)
                <button
                    type="button"
                    aria-label="밥 인증 상세 보기"
                    data-press="off"
                    onClick={onClickComment}
                    className="block h-full w-full">
                    {deferImage ? null : (
                        <PhotoImg
                            loading={priority ? 'eager' : 'lazy'}
                            fetchPriority={priority ? 'high' : 'auto'}
                            decoding="async"
                            src={postImageUrl}
                            alt="밥 인증 사진"
                            onLoad={onImageSettled}
                            onError={onImageSettled}
                            className="h-full w-full object-cover"
                        />
                    )}
                </button>
            )}
            {mealLabel && (
                <PostTypeChip
                    label={mealLabel}
                    className="absolute top-16 left-20 z-10"
                />
            )}
            <div className="absolute bottom-16 left-16 flex flex-row items-center gap-14">
                <button
                    type="button"
                    aria-pressed={isLiked}
                    aria-label={`좋아요 ${currentLikeCount}개`}
                    onClick={onClickLike}
                    // 하트 튀기(animationend 는 버튼까지 올라온다)가 끝나면 끈다
                    onAnimationEnd={() => setLikePop(false)}
                    className="relative flex min-h-40 items-center justify-center gap-8 rounded-full bg-black/45 px-12 py-12 before:absolute before:-inset-2 before:content-['']">
                    {isLiked ? (
                        <HeartFilledIcon
                            aria-hidden="true"
                            className={`size-16 ${likePop ? 'motion-like-pop' : ''}`}
                        />
                    ) : (
                        <HeartWhiteIcon
                            aria-hidden="true"
                            className="size-16"
                        />
                    )}
                    {currentLikeCount > 0 && (
                        <span className="text-body2-semibold text-white">
                            {currentLikeCount}
                        </span>
                    )}
                </button>
                {!isComment && (
                    <button
                        type="button"
                        aria-label="댓글 보기"
                        className="relative flex size-40 items-center justify-center rounded-full bg-black/45 p-12 before:absolute before:-inset-2 before:content-['']"
                        onClick={onClickComment}>
                        <CommentIcon
                            aria-hidden="true"
                            strokecolor={COLORS.white}
                            className="size-16"
                        />
                    </button>
                )}
            </div>
            <ActionToast
                message={likeError}
                onClose={() => setLikeError(null)}
            />
        </div>
    )
}

// 시안 1060:14145 사진 왼쪽 위 "점심" 칩.
const PostTypeChip = ({
    label,
    className
}: {
    label: string
    className?: string
}) => {
    return (
        <div
            className={`flex items-center justify-center rounded-full bg-white/90 px-12 py-4 ${className}`}>
            <span className="text-caption-medium text-gray-7">{label}</span>
        </div>
    )
}
