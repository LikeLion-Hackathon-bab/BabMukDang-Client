import { allergyLabels } from '@/apis/profile'
import { Link, useSearchParams } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { useEffect } from 'react'

import {
    ProfileModal,
    ProfileSection,
    FriendProfileSection
} from '@/components'
import { useGetMemberProfileDetail } from '@/query/profileQuery'
import { useGetArticlesByMember } from '@/query/articlesQuery'
import { KebabButton } from '@/components/shared/KebabButton'
import { useBlockFlow } from '@/components/features/report/useBlockFlow'
import { useReportFlow } from '@/components/features/report/useReportFlow'
import { useHeader } from '@/hooks'
import { useAuthStore } from '@/store'

// /friend-profile?memberId=… (친구 목록의 친구 이름에서 진입)
export function FriendProfilePage() {
    const [params] = useSearchParams()
    const memberId = Number(params.get('memberId'))
    const { data, isLoading, isError, error, refetch } =
        useGetMemberProfileDetail(memberId)
    const articles = useGetArticlesByMember(memberId)
    const profile = data?.data
    const { userId } = useAuthStore()
    const isMe = Number(userId) === memberId
    const name = profile?.userName ?? '이 회원'
    const { openReport, reportUi } = useReportFlow()
    const { blockLabel, openBlock, blockUi } = useBlockFlow(
        memberId,
        name,
        Boolean(profile) && !isMe
    )
    // 머리 오른쪽 ⋯: 신고하기·차단하기(내 프로필이면 두지 않는다)
    const { setRightElement, resetHeader } = useHeader()
    useEffect(() => {
        if (!profile || isMe) return
        setRightElement(
            <KebabButton
                label={`${name}님 더보기`}
                items={[
                    {
                        label: '신고하기',
                        onSelect: () =>
                            openReport({ type: 'MEMBER', id: memberId })
                    },
                    { label: blockLabel, onSelect: openBlock, danger: true }
                ]}
            />
        )
    }, [profile, isMe, name, memberId, blockLabel])
    useEffect(() => () => resetHeader(), [])
    // 주소가 잘못됐거나 없는 회원이면 다시 불러와도 소용없어서 친구 목록으로 안내한다(CE-24).
    const notFound =
        !Number.isInteger(memberId) ||
        memberId <= 0 ||
        (isAxiosError(error) && error.response?.status === 404)

    if (notFound)
        return (
            <div className="flex h-full flex-col items-center justify-center gap-12">
                <span className="text-body2-medium text-gray-6">
                    친구를 찾을 수 없어요.
                </span>
                <Link
                    to="/matching?tab=invitation"
                    className="rounded-12 text-body2-semibold text-gray-7 flex min-h-44 items-center bg-white px-16">
                    친구 목록으로
                </Link>
            </div>
        )
    if (isError)
        return (
            <div className="flex h-full flex-col items-center justify-center gap-12">
                <span className="text-body2-medium text-gray-6">
                    친구 프로필을 불러오지 못했어요.
                </span>
                <button
                    type="button"
                    className="text-body2-semibold text-gray-8"
                    onClick={() => refetch()}>
                    다시 불러오기
                </button>
            </div>
        )
    if (isLoading || !profile)
        return (
            <div className="flex h-full items-center justify-center">
                <span className="text-body2-medium text-gray-5">
                    친구 프로필을 불러오는 중…
                </span>
            </div>
        )

    const likes = profile.likes.map(like => like.label)
    const dislikes = profile.dislikes.map(dislike => dislike.label)
    const allergies = allergyLabels(profile)
    return (
        <div className="relative h-full min-h-full">
            {/* 프로필 섹션 */}
            <ProfileSection
                profileImgUrl={profile.profileImageUrl}
                name={profile.userName}
                description={profile.bio}
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
                isFriend={true}
            />
            {/* 다른 회원의 친구 수·밥약 수 API가 없어 '-'로 둔다(spring.patch 참고) */}
            <FriendProfileSection
                friends={null}
                completedMeetings={null}
                uncompletedMeetings={null}
                articles={articles.data?.data.content ?? []}
                articlesState={
                    articles.isLoading
                        ? 'loading'
                        : articles.error && !articles.data
                          ? 'error'
                          : 'ready'
                }
                onRetryArticles={() => articles.refetch()}
            />
            <ProfileModal
                id="profile-notify-modal"
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
            />
            {reportUi}
            {blockUi}
        </div>
    )
}
