import { useEffect } from 'react'

import { BOTTOM_NAVIGATION_HEIGHT } from '@/constants/bottomNav'

import { useHeader } from '@/hooks'
import {
    FriendInviteModal,
    ProfileModal,
    ProfileButtonSection,
    ProfileSection
} from '@/components'
import {
    useAllFriendMeals,
    useGetMeetings,
    useGetMyProfileDetail
} from '@/query'
import { useMyChallenge } from '@/query/challengeQuery'
import { logout as logoutAccount } from '@/apis/auth'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store'

export function ProfilePage() {
    const { hideHeader, resetHeader } = useHeader()
    const { data: profileData, isError, refetch } = useGetMyProfileDetail()
    const { data: friendMeals } = useAllFriendMeals()
    const { data: meetings } = useGetMeetings()
    const { data: challenge } = useMyChallenge()
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    const { mutate: logout } = useMutation({
        mutationFn: logoutAccount,
        onSuccess: () => {
            clearSession()
            cache.clear()
            navigate('/login', { replace: true })
        },
        onError: () =>
            window.alert('로그아웃하지 못했어요. 다시 시도해 주세요.')
    })
    const profile = profileData?.data
    useEffect(() => {
        hideHeader()
        return () => {
            resetHeader()
        }
    }, [])
    const likes = (profile?.likes ?? []).map(like => like.label)
    const dislikes = (profile?.dislikes ?? []).map(dislike => dislike.label)
    const allergies = (profile?.allergies ?? []).map(allergy => allergy.label)
    const meetingList = meetings ?? []
    return (
        <main className="relative h-full min-h-full">
            {/* 프로필 섹션: 서버 값이 오기 전에는 목업 대신 빈 자리를 둔다 */}
            {profile ? (
                <ProfileSection
                    profileImgUrl={profile.profileImageUrl}
                    name={profile.userName}
                    description={profile.bio}
                    likes={likes}
                    dislikes={dislikes}
                    allergies={allergies}
                    isFriend={false}
                />
            ) : (
                <section className="-ml-20 flex h-200 w-screen flex-col items-center justify-center gap-12 bg-white py-20">
                    {isError ? (
                        <button
                            type="button"
                            className="text-body2-medium text-gray-6"
                            onClick={() => refetch()}>
                            프로필을 불러오지 못했어요. 다시 불러오기
                        </button>
                    ) : (
                        <span className="text-body2-medium text-gray-4">
                            프로필을 불러오는 중…
                        </span>
                    )}
                </section>
            )}
            <ProfileButtonSection
                friends={friendMeals?.data.length ?? 0}
                completedMeetings={
                    meetingList.filter(meeting => meeting.isCompleted).length
                }
                uncompletedMeetings={
                    meetingList.filter(meeting => !meeting.isCompleted).length
                }
                challengeCount={challenge?.data.week.completed ?? 0}
            />
            <button
                className={`text-caption-regular text-gray-3 absolute bottom-${BOTTOM_NAVIGATION_HEIGHT} right-0 left-0`}
                onClick={() => {
                    logout()
                }}>
                로그아웃
            </button>
            <FriendInviteModal id="friend-invite-notify-modal" />
            <ProfileModal
                id="profile-notify-modal"
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
            />
        </main>
    )
}
