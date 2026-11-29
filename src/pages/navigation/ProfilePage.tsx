import { allergyLabels } from '@/apis/profile'
import { useEffect } from 'react'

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
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/store'

export function ProfilePage() {
    const { hideHeader, resetHeader } = useHeader()
    const { data: profileData, isError, refetch } = useGetMyProfileDetail()
    const { data: friendMeals, isError: friendsError } = useAllFriendMeals()
    const { data: meetings, error: meetingsError } = useGetMeetings()
    const { data: challenge, isError: challengeError } = useMyChallenge()
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    const { mutate: logout } = useMutation({
        // 푸시 토큰 해제는 최선 노력(최대 1.5초)이고 실패해도 로그아웃은 진행한다(F87)
        mutationFn: async () => {
            await unregisterPushTokenBeforeLogout()
            return logoutAccount()
        },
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
    const allergies = profile ? allergyLabels(profile) : []
    const meetingList = meetings ?? []
    return (
        // Layout이 이미 main을 두므로 여기서는 div로 둔다(A6)
        // 높이를 main에 묶지(h-full) 않는다. 묶으면 넘친 버튼이 main 아래 여백 밖으로 나가 하단 내비 밑에 숨는다(MB-01)
        <div className="relative min-h-full">
            {/* 머리 영역을 숨기는 화면이라 화면낭독기용 제목을 둔다(A5) */}
            <h1 className="sr-only">내 밥그릇</h1>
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
                friends={
                    friendsError && !friendMeals
                        ? null
                        : (friendMeals?.data.length ?? 0)
                }
                completedMeetings={
                    meetingsError && !meetings
                        ? null
                        : meetingList.filter(meeting => meeting.isCompleted)
                              .length
                }
                uncompletedMeetings={
                    meetingsError && !meetings
                        ? null
                        : meetingList.filter(meeting => !meeting.isCompleted)
                              .length
                }
                challengeCount={
                    challengeError && !challenge
                        ? null
                        : (challenge?.data.week.completed ?? 0)
                }
            />
            <button
                type="button"
                className="text-caption-regular text-gray-5 mx-auto mt-8 block min-h-44 px-12"
                onClick={() => {
                    logout()
                }}>
                로그아웃
            </button>
            {/* 메뉴 사진은 CC BY·CC BY-SA 사진이라 앱 안에서 출처 표로 가는 길을 둔다 */}
            <a
                href="/CREDITS-menu-images.md"
                target="_blank"
                rel="noopener noreferrer"
                className="text-caption-regular text-gray-5 mx-auto flex min-h-44 w-fit items-center px-12 underline">
                메뉴 사진 출처
            </a>
            <FriendInviteModal id="friend-invite-notify-modal" />
            <ProfileModal
                id="profile-notify-modal"
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
            />
        </div>
    )
}
