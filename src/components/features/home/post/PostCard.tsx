import { PostCardContent, PostCardHeader } from '@/components'
import { PostCardFooter, type PostRestaurant } from './PostCardFooter'
import { MealTimeText } from '@/constants/post'
type Post = {
    articleId: number
    authorId: number
    authorUsername: string
    imageUrl: string
    mealDate: string
    mealTime: string
    restaurantName: string | null
    // 피드 요약은 spring.patch 반영 뒤, 상세는 지금도 restaurant 를 준다.
    restaurant?: PostRestaurant | null
    likeCount: number
    commentCount: number
    likedByMe: boolean
    createdAt: string
    expiresAt: string
    taggedMemberIds: number[]
}

export function PostCard({
    post,
    isComment = false
}: {
    post: Post
    isComment?: boolean
}) {
    return (
        <div className="flex w-full flex-col gap-12">
            <PostCardHeader
                postId={post.articleId}
                authorId={post.authorId}
                authorUsername={post.authorUsername}
                tags={post.taggedMemberIds}
                postedAt={post.createdAt}
            />
            <PostCardContent
                postImageUrl={post.imageUrl}
                postId={post.articleId}
                likedByMe={post.likedByMe}
                likeCount={post.likeCount}
                commentCount={post.commentCount}
                mealTime={post.mealTime as MealTimeText}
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
