import { memo } from 'react'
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

// 홈 피드는 쪽을 더 받을 때마다 목록 전체를 다시 그렸다(C-PF9). 이미 받은 글 객체는 react-query 가
// 같은 참조로 두므로, props 가 그대로인 카드는 건너뛴다. 200개까지 내리면 카드 렌더가 쪽마다 전부 다시 돌아
// 느린 폰(CPU 4배)에서 한 번에 0.5초 가까이 멈췄다.
export const PostCard = memo(function PostCard({
    post,
    isComment = false,
    onRemoveMyTag,
    priority = false,
    deferImage = false,
    onImageSettled
}: {
    post: Post
    isComment?: boolean
    priority?: boolean
    // 홈 2번째 카드부터: 첫 카드 사진이 올 때까지 사진을 받지 않는다(C-PF7)
    deferImage?: boolean
    onImageSettled?: () => void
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
                priority={priority || isComment}
                deferImage={deferImage}
                onImageSettled={onImageSettled}
            />
            {post.restaurant?.placeId && (
                <div className="w-full">
                    <PostCardFooter
                        restaurantInfo={post.restaurant}
                        imageUrl={deferImage ? null : post.imageUrl}
                    />
                </div>
            )}
        </div>
    )
})
