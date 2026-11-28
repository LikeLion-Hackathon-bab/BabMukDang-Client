import { parseServerTime } from '@/lib/serverTime'
import { useAuthStore } from '@/store'
import { KebabButton, TagPerson } from '@/components'
import { ProfileDefaultIcon } from '@/assets/icons'
import { useDeleteArticle, useGetProfiles } from '@/query'
import { useQueryClient } from '@tanstack/react-query'

export const PostCardHeader = ({
    postId,
    authorId,
    authorUsername,
    tags,
    postedAt
}: {
    postId: number
    authorId: number
    authorUsername: string
    tags?: number[]
    postedAt: string
}) => {
    const { userId } = useAuthStore()
    const { data: profiles } = useGetProfiles(tags || [])
    const cache = useQueryClient()
    const { mutate: deletePost, isPending: isDeleting } = useDeleteArticle(
        () => {
            cache.invalidateQueries({ queryKey: ['homeArticles'] })
            cache.invalidateQueries({ queryKey: ['myArticles'] })
        },
        () => window.alert('게시물을 삭제하지 못했어요. 다시 시도해 주세요.')
    )
    const handleDelete = () => {
        if (isDeleting) return
        if (!window.confirm('게시물을 삭제할까요?')) return
        deletePost({ articleId: postId })
    }
    return (
        <div className="flex w-full flex-row items-center justify-between gap-8">
            {/* 프로필 태그 */}
            <div className="flex min-w-0 flex-row flex-wrap gap-8">
                {/* 프로필 */}
                <div className="flex min-w-0 flex-row items-center gap-10 [&>svg]:shrink-0">
                    <ProfileDefaultIcon />
                    <span className="text-body1-bold min-w-0 break-words text-black">
                        {authorUsername}
                    </span>
                </div>
                {/* 태그 */}
                <div className="flex flex-row flex-wrap items-center gap-8">
                    {tags &&
                        profiles
                            ?.map(profile => profile.username)
                            .map((tag, i) => (
                                <TagPerson
                                    key={`${tag}-${i}`}
                                    name={tag}
                                />
                            ))}
                </div>
            </div>
            {/* 시간 케밥 */}
            <div className="flex shrink-0 flex-row items-end gap-6">
                {/* 시간 */}
                <span className="text-caption-medium text-right text-nowrap text-gray-300">
                    {formatTime(postedAt)}
                </span>
                {/* 케밥 버튼 */}
                {Number(userId) === authorId && (
                    <KebabButton onClick={handleDelete} />
                )}
            </div>
        </div>
    )
}

const moreTagged = (tags?: number[]) => {
    if (!tags) return []
    if (tags.length > 2) {
        return [tags[0], `${tags[1]} 외 ${tags.length - 2}명`]
    }
    return tags
}

const formatTime = (time: string) => {
    const date = parseServerTime(time)
    // 24시간 전이 최대
    const now = new Date()
    // 서버 시계가 조금 앞서도 음수(-N시간 전)가 나오지 않게 한다.
    const diff = Math.max(0, now.getTime() - date.getTime())
    const diffHours = Math.floor(diff / (1000 * 60 * 60))
    if (diffHours < 24) {
        return `${diffHours}시간 전`
    }
    const diffDays = Math.floor(diff / (1000 * 60 * 60 * 24))
    if (diffDays < 30) {
        return `${diffDays}일 전`
    }
    return date.toLocaleString('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit'
    })
}
