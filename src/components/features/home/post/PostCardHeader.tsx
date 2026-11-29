import { parseServerTime } from '@/lib/serverTime'
import { summarizeTags } from '@/constants/post'
import { useAuthStore } from '@/store'
import { KebabButton, TagPerson } from '@/components'
import { ProfileDefaultIcon } from '@/assets/icons'
import { useDeleteArticle, useGetProfiles } from '@/query'
import { useQueryClient } from '@tanstack/react-query'
import { useReportFlow } from '@/components/features/report/useReportFlow'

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
    // 작성자가 자기 자신을 태그한 값만 뺀다. 이름이 바로 옆에 있어서 칩이 겹친다.
    // 보는 사람이 태그된 경우("@나")는 남긴다.
    const tagIds = [...new Set((tags ?? []).map(Number))].filter(
        id => id !== Number(authorId)
    )
    const { data: profiles, isLoading: tagsLoading } = useGetProfiles(tagIds)
    // 받는 중에는 '외 N인'이 잠깐 보였다 바뀌지 않게 칩을 숨긴다
    const tagLabels =
        tagIds.length && !tagsLoading
            ? summarizeTags(
                  (profiles ?? []).map(p => p.username).filter(Boolean),
                  tagIds.length
              )
            : []
    const cache = useQueryClient()
    const { mutate: deletePost, isPending: isDeleting } = useDeleteArticle(
        () => {
            cache.invalidateQueries({ queryKey: ['homeArticles'] })
            cache.invalidateQueries({ queryKey: ['myArticles'] })
        },
        () => window.alert('게시물을 삭제하지 못했어요. 다시 시도해 주세요.')
    )
    const { openReport, reportUi } = useReportFlow()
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
                {/* 태그된 친구(시안 1060:14145): 2명까지 "@이름", 넘으면 "@첫째" "@둘째 외 N인" */}
                {tagLabels.length > 0 && (
                    <ul
                        aria-label="함께 먹은 친구"
                        className="flex min-w-0 flex-row flex-wrap items-center gap-8">
                        {tagLabels.map((label, i) => (
                            <li key={`${label}-${i}`}>
                                <TagPerson name={label} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            {/* 시간 케밥 */}
            <div className="flex shrink-0 flex-row items-end gap-6">
                {/* 시간 */}
                <span className="text-caption-medium text-gray-5 text-right text-nowrap">
                    {formatTime(postedAt)}
                </span>
                {/* 케밥 버튼 */}
                {/* 내 글은 삭제, 남의 글은 신고 */}
                {Number(userId) === authorId ? (
                    <KebabButton onClick={handleDelete} />
                ) : (
                    <KebabButton
                        label={`${authorUsername}님 게시물 더보기`}
                        items={[
                            {
                                label: '신고하기',
                                onSelect: () =>
                                    openReport({ type: 'ARTICLE', id: postId })
                            }
                        ]}
                    />
                )}
            </div>
            {reportUi}
        </div>
    )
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
