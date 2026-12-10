import { summarizeTags } from '@/constants/post'
import { useAuthStore } from '@/store'
import { KebabButton } from '@/components/shared/KebabButton'
import { TagPerson } from '@/components/shared/TagPerson'
import { RelativeTime } from '@/components/shared/RelativeTime'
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
import { useBlockPicker } from '@/components/features/report/useBlockPicker'
import { Link, useMatch, useNavigate } from 'react-router-dom'
import {
    friendProfilePath,
    type FriendProfileLinkState
} from '@/components/features/friend/friendLinks'
import { useConfirm } from '@/components/shared/useConfirm'

export const PostCardHeader = ({
    postId,
    authorId,
    authorUsername,
    tags,
    postedAt,
    edited = false,
    visibility = 'FRIENDS',
    hiddenInMyFeed = false,
    onRemoveMyTag
}: {
    postId: number
    authorId: number
    authorUsername: string
    tags?: number[]
    postedAt: string
    // 글쓴이가 고친 글이면 시각 옆에 "수정됨"을 보인다. 좋아요·댓글이 고치기 전 내용에 달렸을 수 있어서다.
    edited?: boolean
    visibility?: 'FRIENDS' | 'PRIVATE'
    hiddenInMyFeed?: boolean
    // 게시물 화면에서 내가 수락한 태그가 있을 때만 넘긴다. ⋯ 메뉴에 "태그에서 나 빼기"를 둔다.
    onRemoveMyTag?: () => void
}) => {
    const { userId } = useAuthStore()
    const isMine = Number(userId) === Number(authorId)
    const navigate = useNavigate()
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
            // 기본 staleTime 이 30초라 바로 들어가도 옛 값이 보이지 않게 내 글이 들어간 다른 화면도 낡음 표시한다(C-SP3)
            for (const queryKey of [
                ['articlesByMember'],
                ['myChallenge'],
                ['myStatistics']
            ])
                cache.invalidateQueries({ queryKey })
            // 글 화면에서 지웠으면 그 화면은 그대로 두고, 다음에 들어올 때만 다시 받는다
            cache.invalidateQueries({
                queryKey: ['article', postId],
                refetchType: 'none'
            })
        },
        // 브라우저 기본 알림창 대신 앱 안내(DS-21)
        () =>
            useNoticeStore
                .getState()
                .show('밥 인증을 삭제하지 못했어요. 다시 시도해 주세요.')
    )
    const { openReport, reportUi } = useReportFlow()
    // 글 화면에서 차단하면 더 볼 글이 없어 뒤로 간다. 홈에서는 피드를 다시 받아 글이 빠진다(E-06)
    const onPostPage = useMatch('/post/:postId') !== null
    const { openBlock, blockUi } = useBlockPicker({
        onBlocked: () => {
            if (onPostPage) navigate(-1)
        }
    })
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
    const { ask, dialog: confirmDialog } = useConfirm()
    const handleDelete = async () => {
        if (isDeleting) return
        const ok = await ask({
            title: '밥 인증을 삭제할까요?',
            description: '삭제한 글은 되돌릴 수 없어요.',
            confirmText: '삭제하기',
            danger: true
        })
        if (!ok) return
        deletePost({ articleId: postId })
    }
    return (
        <div className="flex w-full flex-row items-center justify-between gap-8">
            {/* 프로필 태그 */}
            <div className="flex min-w-0 flex-row flex-wrap gap-8">
                {/* 프로필: 이름·사진을 누르면 그 사람 밥그릇으로 간다(F78). 내 글이면 내 밥그릇 */}
                <Link
                    to={isMine ? '/profile' : friendProfilePath(authorId)}
                    state={
                        isMine
                            ? undefined
                            : ({
                                  nickname: authorUsername,
                                  profileImageUrl: null
                              } satisfies FriendProfileLinkState)
                    }
                    aria-label={`${authorUsername} 프로필 보기`}
                    className="rounded-8 relative flex min-w-0 flex-row items-center gap-10 before:absolute before:inset-x-0 before:-inset-y-4 before:content-[''] [&>svg]:shrink-0">
                    <ProfileDefaultIcon />
                    <span className="text-body1-bold min-w-0 break-words text-black">
                        {authorUsername}
                    </span>
                </Link>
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
                <RelativeTime
                    value={postedAt}
                    className="text-caption-medium text-gray-5 text-right text-nowrap"
                />
                {edited && (
                    <span className="text-caption-medium text-gray-5 text-nowrap">
                        수정됨
                    </span>
                )}
                {/* 케밥 버튼 */}
                {/* 내 글은 수정·공개 범위·삭제, 남의 글은 숨기기·(태그 빼기)·신고 */}
                {isMine ? (
                    <KebabButton
                        label="내 밥 인증 더보기"
                        items={[
                            {
                                label: '수정하기',
                                onSelect: () => navigate(`/post/${postId}/edit`)
                            },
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
                        label={`${authorUsername}님 밥 인증 더보기`}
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
                            ...(onRemoveMyTag
                                ? [
                                      {
                                          label: '태그에서 나 빼기',
                                          onSelect: onRemoveMyTag
                                      }
                                  ]
                                : []),
                            {
                                label: '신고하기',
                                onSelect: () =>
                                    openReport({ type: 'ARTICLE', id: postId })
                            },
                            {
                                label: `${authorUsername}님 차단하기`,
                                onSelect: () =>
                                    openBlock({
                                        memberId: authorId,
                                        name: authorUsername
                                    }),
                                danger: true
                            }
                        ]}
                    />
                )}
            </div>
            {reportUi}
            {blockUi}
            {confirmDialog}
        </div>
    )
}
