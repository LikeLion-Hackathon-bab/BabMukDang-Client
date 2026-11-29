import { allergyLabels } from '@/apis/profile'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useRef } from 'react'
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
import { useRemoveFriend } from '@/query/friendsQuery'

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
    const navigate = useNavigate()
    const goToFriendList = (toast: string) =>
        navigate('/matching?tab=invitation', {
            replace: true,
            state: { toast }
        })
    const unlink = useRemoveFriend(
        () => goToFriendList('친구를 끊었어요.'),
        e =>
            // 이미 친구가 아니면(다른 기기에서 끊음 등) 끊은 것과 같다.
            // 서버에 이 API가 없을 때의 404와 섞이지 않게 오류 코드까지 본다.
            isAxiosError(e) &&
            e.response?.status === 404 &&
            e.response.data?.code === 'FRIEND_NOT_FOUND'
                ? goToFriendList('이미 친구가 아니에요.')
                : window.alert('친구를 끊지 못했어요. 다시 시도해 주세요.')
    )
    // 확인 창이 닫힌 직후 같은 프레임의 두 번째 누름은 isPending 전에 들어오므로 ref로 막는다
    const submittingRef = useRef(false)
    const handleUnlink = () => {
        if (submittingRef.current || unlink.isPending || !profile) return
        submittingRef.current = true
        const ok = window.confirm(
            `${profile.userName}님과 친구를 끊을까요?\n서로의 밥 인증이 홈에 보이지 않고 밥약 초대도 할 수 없어요. 상대에게 알림은 가지 않아요.`
        )
        if (!ok) {
            submittingRef.current = false
            return
        }
        unlink.mutate(memberId, {
            onError: () => {
                submittingRef.current = false
            }
        })
    }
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
            {/* 친구 끊기: 자주 쓰지 않는 동작이라 맨 아래 작은 글자 버튼으로 둔다 */}
            <div className="flex justify-center py-20">
                <button
                    type="button"
                    onClick={handleUnlink}
                    disabled={unlink.isPending}
                    aria-busy={unlink.isPending}
                    className="text-body2-medium text-gray-5 min-h-44 px-16 underline-offset-2 hover:underline disabled:opacity-50">
                    {unlink.isPending ? '친구 끊는 중…' : '친구 끊기'}
                </button>
            </div>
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
