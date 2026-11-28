import {
    HeartIcon,
    CommentIcon,
    HeartFilledIcon,
    HeartWhiteIcon
} from '@/assets/icons'
import { useLikeArticle } from '@/query'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { COLORS } from '@/constants/colors'
import { mealTimeMapReverse, MealTimeText } from '@/constants/post'
import { LikePostResponse } from '@/apis/dto'

export const PostCardContent = ({
    postImageUrl,
    postId,
    isComment,
    mealTime,
    likedByMe,
    likeCount,
    commentCount
}: {
    postImageUrl: string
    postId: number
    isComment?: boolean
    mealTime: MealTimeText
    likedByMe: boolean
    likeCount: number
    commentCount: number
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
    const onSuccess = (data: LikePostResponse) => {
        setIsLiked(data.liked)
        setCurrentLikeCount(data.likeCount)
    }
    const onError = () => {
        // 실패하면 서버 상태를 모르므로 화면 값을 바꾸지 않는다.
    }
    const { mutate: likeArticle, isPending: isLikePending } = useLikeArticle(
        onSuccess,
        onError
    )
    const onClickLike = () => {
        if (isLikePending) return
        likeArticle({ articleId: postId, like: !isLiked })
    }

    const navigate = useNavigate()
    const onClickComment = () => {
        navigate(`/post/${postId}`)
    }
    return (
        <div className="relative -ml-20 aspect-square w-screen bg-gray-200">
            {isComment ? (
                <img
                    loading="lazy"
                    decoding="async"
                    src={postImageUrl}
                    alt="restaurant"
                    className="h-full w-full object-cover"
                />
            ) : (
                <button
                    type="button"
                    aria-label="게시물 상세 보기"
                    onClick={onClickComment}
                    className="block h-full w-full">
                    <img
                        loading="lazy"
                        decoding="async"
                        src={postImageUrl}
                        alt="restaurant"
                        className="h-full w-full object-cover"
                    />
                </button>
            )}
            <PostTypeChip
                mealTime={mealTime}
                className="absolute top-16 left-20 z-10"
            />
            <div className="absolute bottom-16 left-16 flex flex-row items-center gap-14">
                <button
                    type="button"
                    aria-pressed={isLiked}
                    aria-label={`좋아요 ${currentLikeCount}개`}
                    onClick={onClickLike}
                    className="relative flex min-h-40 items-center justify-center gap-8 rounded-full bg-white/30 px-12 py-12 before:absolute before:-inset-2 before:content-['']">
                    {isLiked ? (
                        <HeartFilledIcon
                            aria-hidden="true"
                            className="size-16"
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
                        className="relative flex size-40 items-center justify-center rounded-full bg-white/30 p-12 before:absolute before:-inset-2 before:content-['']"
                        onClick={onClickComment}>
                        <CommentIcon
                            aria-hidden="true"
                            strokecolor={COLORS.white}
                            className="size-16"
                        />
                    </button>
                )}
            </div>
        </div>
    )
}

const PostTypeChip = ({
    mealTime,
    className
}: {
    mealTime: MealTimeText
    className?: string
}) => {
    return (
        <div
            className={`flex items-center justify-center rounded-full bg-gray-100 px-12 py-4 ${className}`}>
            <span className="text-caption-medium text-gray-700">
                {mealTimeMapReverse[mealTime]}
            </span>
        </div>
    )
}
