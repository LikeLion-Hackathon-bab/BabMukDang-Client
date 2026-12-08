import { allergyLabels, dislikeLabels, likeLabels } from '@/apis/profile'
import { readPendingReferralCode } from '@/apis/referral'
import { useEffect, useRef } from 'react'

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
    useGetMyProfileDetail,
    useOnboardingStatus
} from '@/query'
import { useMyChallenge } from '@/query/challengeQuery'
import { Link } from 'react-router-dom'
import { useLogoutAccount } from '@/pages/settings/useLogoutAccount'
import {
    LoadingSkeleton,
    ProfileSectionSkeleton
} from '@/components/shared/Skeleton'

export function ProfilePage() {
    const { hideHeader, resetHeader } = useHeader()
    const { data: profileData, isError, refetch } = useGetMyProfileDetail()
    const { data: friendMeals, isError: friendsError } = useAllFriendMeals()
    const { data: meetings, error: meetingsError } = useGetMeetings()
    const { data: challenge, isError: challengeError } = useMyChallenge()
    const { mutate: logout } = useLogoutAccount()
    const profile = profileData?.data
    useEffect(() => {
        hideHeader()
        return () => {
            resetHeader()
        }
    }, [])
    // 로그인한 채 초대 링크(/invite?code=)로 왔으면 친구 초대 시트를 열어 그 코드를 등록한다(E-03).
    // 가입을 마친 회원일 때만, 한 번만 연다. 가입 중인 회원의 코드는 가입을 마칠 때 등록한다
    const { data: onboarded } = useOnboardingStatus(true)
    const autoOpened = useRef(false)
    useEffect(() => {
        if (onboarded !== true || autoOpened.current) return
        if (!readPendingReferralCode()) return
        const sheet = document.getElementById('friend-invite-notify-modal') as
            | (HTMLElement & { showPopover?: () => void })
            | null
        if (!sheet) return
        autoOpened.current = true
        if (!sheet.matches(':popover-open')) sheet.showPopover?.()
    }, [onboarded])
    const likes = profile ? likeLabels(profile) : []
    const dislikes = profile ? dislikeLabels(profile) : []
    const allergies = profile ? allergyLabels(profile) : []
    const meetingList = meetings ?? []
    return (
        // Layout이 이미 main을 두므로 여기서는 div로 둔다(A6)
        // 높이를 main에 묶지(h-full) 않는다. 묶으면 넘친 버튼이 main 아래 여백 밖으로 나가 하단 내비 밑에 숨는다(MB-01)
        <div className="relative min-h-full">
            {/* 머리 영역을 숨기는 화면이라 화면낭독기용 제목을 둔다(A5) */}
            <h1 className="sr-only">내 밥그릇</h1>
            {/* 설정(알림·개인정보·탈퇴 등)으로 가는 톱니 버튼 */}
            <Link
                to="/settings"
                aria-label="설정"
                className="text-gray-6 absolute top-8 right-0 z-10 flex h-44 w-44 items-center justify-center">
                <svg
                    aria-hidden="true"
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round">
                    <circle
                        cx="12"
                        cy="12"
                        r="3"
                    />
                    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
                </svg>
            </Link>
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
                    memberId={profile.memberId}
                />
            ) : isError ? (
                <section className="w-app -ml-20 flex h-200 flex-col items-center justify-center gap-12 bg-white py-20">
                    <button
                        type="button"
                        className="text-body2-medium text-gray-6"
                        onClick={() => refetch()}>
                        프로필을 불러오지 못했어요. 다시 불러오기
                    </button>
                </section>
            ) : (
                <LoadingSkeleton text="프로필을 불러오는 중…">
                    <ProfileSectionSkeleton />
                </LoadingSkeleton>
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
