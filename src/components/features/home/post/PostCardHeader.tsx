import { parseServerTime } from '@/lib/serverTime'
import { summarizeTags } from '@/constants/post'
import { useAuthStore } from '@/store'
import { KebabButton, TagPerson } from '@/components'
import { ProfileDefaultIcon } from '@/assets/icons'
import {
    useChangeArticleVisibility,
    useDeleteArticle,
    useGetProfiles,
    useHideArticleInMyFeed,
    useUndoHideInMyFeed
} from '@/query'
import { useNoticeStore } from '@/store/noticeStore'
import { useQueryClient } from '@tanstack/react-query'
import { useReportFlow } from '@/components/features/report/useReportFlow'

export const PostCardHeader = ({
    postId,
    authorId,
    authorUsername,
    tags,
    postedAt,
    visibility = 'FRIENDS',
    hiddenInMyFeed = false
}: {
    postId: number
    authorId: number
    authorUsername: string
    tags?: number[]
    postedAt: string
    visibility?: 'FRIENDS' | 'PRIVATE'
    hiddenInMyFeed?: boolean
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
    const isPrivate = visibility === 'PRIVATE'
    const notify = useNoticeStore(state => state.show)
    const { mutate: changeVisibility, isPending: isChanging } =
        useChangeArticleVisibility()
    const handleVisibility = () => {
        if (isChanging) return
        const next = isPrivate ? 'FRIENDS' : 'PRIVATE'
        changeVisibility(
            { articleId: postId, visibility: next },
            {
                onSuccess: () =>
                    notify(
                        next === 'PRIVATE'
                            ? '나만 보기로 바꿨어요. 친구에게 보이지 않아요.'
                            : '친구 공개로 바꿨어요.'
                    ),
                onError: () =>
                    notify('공개 범위를 바꾸지 못했어요. 다시 시도해 주세요.')
            }
        )
    }
    // 숨기면 카드가 바로 홈에서 빠져 이 컴포넌트가 사라진다. mutate 의 onSuccess 는
    // 사라진 컴포넌트에서 불리지 않으므로 mutateAsync 의 결과로 안내를 띄운다.
    const { mutateAsync: setHidden } = useHideArticleInMyFeed()
    const undoHide = useUndoHideInMyFeed()
    const handleHide = (hidden: boolean) =>
        setHidden({ articleId: postId, hidden })
            .then(() =>
                hidden
                    ? notify('홈에서 이 글을 숨겼어요.', {
                          label: '되돌리기',
                          run: () =>
                              undoHide(postId)
                                  .then(() => notify('다시 홈에 보여요.'))
                                  .catch(() =>
                                      notify(
                                          '숨기기를 취소하지 못했어요. 다시 시도해 주세요.'
                                      )
                                  )
                      })
                    : notify('다시 홈에 보여요.')
            )
            .catch(() =>
                notify(
                    hidden
                        ? '글을 숨기지 못했어요. 다시 시도해 주세요.'
                        : '숨기기를 취소하지 못했어요. 다시 시도해 주세요.'
                )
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
                {isPrivate && (
                    <span className="text-caption-medium text-gray-6 bg-gray-2 rounded-full px-8 py-2 text-nowrap">
                        나만 보기
                    </span>
                )}
                <span className="text-caption-medium text-gray-5 text-right text-nowrap">
                    {formatTime(postedAt)}
                </span>
                {/* 케밥 버튼 */}
                {/* 내 글은 삭제, 남의 글은 신고 */}
                {Number(userId) === authorId ? (
                    <KebabButton
                        label="내 게시물 더보기"
                        items={[
                            {
                                label: isPrivate
                                    ? '친구 공개로 바꾸기'
                                    : '나만 보기로 바꾸기',
                                onSelect: handleVisibility
                            },
                            {
                                label: '삭제하기',
                                onSelect: handleDelete,
                                danger: true
                            }
                        ]}
                    />
                ) : (
                    <KebabButton
                        label={`${authorUsername}님 게시물 더보기`}
                        items={[
                            hiddenInMyFeed
                                ? {
                                      label: '숨기기 취소',
                                      onSelect: () => handleHide(false)
                                  }
                                : {
                                      label: '홈에서 숨기기',
                                      onSelect: () => handleHide(true)
                                  },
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
