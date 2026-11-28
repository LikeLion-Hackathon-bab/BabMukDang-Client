import { allergyLabels } from '@/apis/profile'
import { useSearchParams } from 'react-router-dom'

import {
    ProfileModal,
    ProfileSection,
    FriendProfileSection
} from '@/components'
import { useGetMemberProfileDetail } from '@/query/profileQuery'
import { useGetArticlesByMember } from '@/query/articlesQuery'

// /friend-profile?memberId=… (친구 목록의 친구 이름에서 진입)
export function FriendProfilePage() {
    const [params] = useSearchParams()
    const memberId = Number(params.get('memberId'))
    const { data, isLoading, isError, refetch } =
        useGetMemberProfileDetail(memberId)
    const { data: articles } = useGetArticlesByMember(memberId)
    const profile = data?.data

    if (!Number.isInteger(memberId) || memberId <= 0 || isError)
        return (
            <main className="flex h-full flex-col items-center justify-center gap-12">
                <span className="text-body2-medium text-gray-6">
                    친구 프로필을 불러오지 못했어요.
                </span>
                {memberId > 0 && (
                    <button
                        type="button"
                        className="text-body2-semibold text-gray-8"
                        onClick={() => refetch()}>
                        다시 불러오기
                    </button>
                )}
            </main>
        )
    if (isLoading || !profile)
        return (
            <main className="flex h-full items-center justify-center">
                <span className="text-body2-medium text-gray-4">
                    친구 프로필을 불러오는 중…
                </span>
            </main>
        )

    const likes = profile.likes.map(like => like.label)
    const dislikes = profile.dislikes.map(dislike => dislike.label)
    const allergies = allergyLabels(profile)
    return (
        <main className="relative h-full min-h-full">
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
                articles={articles?.data.content ?? []}
            />
            <ProfileModal
                id="profile-notify-modal"
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
            />
        </main>
    )
}
