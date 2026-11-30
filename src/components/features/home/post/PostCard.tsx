import { PostCardContent } from './PostCardContent'
import { PostCardHeader } from './PostCardHeader'
import { PostCardFooter, type PostRestaurant } from './PostCardFooter'
type Post = {
    articleId: number
    authorId: number
    authorUsername: string
    imageUrl: string
    mealDate: string
    // Spring 은 '12:00:00' 문자열, 예전 DTO 타입은 LocalTime 객체라 둘 다 받는다.
    mealTime: string | { hour: number; minute: number }
    restaurantName: string | null
    // 피드 요약은 spring.patch 반영 뒤, 상세는 지금도 restaurant 를 준다.
    restaurant?: PostRestaurant | null
    likeCount: number
    commentCount: number
    likedByMe: boolean
    createdAt: string
    expiresAt: string
    taggedMemberIds: number[]
    // 고친 적 있으면 시각. 머리에 "수정됨"을 붙인다.
    editedAt?: string | null
    visibility?: 'FRIENDS' | 'PRIVATE'
    hiddenInMyFeed?: boolean
}

export function PostCard({
    post,
    isComment = false,
    onRemoveMyTag
}: {
    post: Post
    isComment?: boolean
    onRemoveMyTag?: () => void
}) {
    return (
        <div className="flex w-full flex-col gap-12">
            <PostCardHeader
                postId={post.articleId}
                authorId={post.authorId}
                authorUsername={post.authorUsername}
                tags={post.taggedMemberIds}
                postedAt={post.createdAt}
                edited={Boolean(post.editedAt)}
                visibility={post.visibility}
                hiddenInMyFeed={post.hiddenInMyFeed}
                onRemoveMyTag={onRemoveMyTag}
            />
            <PostCardContent
                postImageUrl={post.imageUrl}
                postId={post.articleId}
                likedByMe={post.likedByMe}
                likeCount={post.likeCount}
                commentCount={post.commentCount}
                mealTime={post.mealTime}
                isComment={isComment}
            />
            {(post.restaurant?.placeName || post.restaurantName) && (
                <div className="w-full">
                    <PostCardFooter
                        restaurantInfo={
                            post.restaurant?.placeName
                                ? post.restaurant
                                : { placeName: post.restaurantName }
                        }
                        imageUrl={post.imageUrl}
                    />
                </div>
            )}
        </div>
    )
}
