import { allergyLabels, dislikeLabels, likeLabels } from '@/apis/profile'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useRef } from 'react'
import { isAxiosError } from 'axios'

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
import { useFriendRelation, useRemoveFriend } from '@/query/friendsQuery'
import {
    RelationButtons,
    type FriendProfileLinkState
} from '@/components/features/friend'
import { Avatar } from '@/components/shared/Avatar'
import { MemberTag } from '@/components/shared/MemberTag'
import { LoadError } from '@/components/shared/LoadState'
import { apiErrorOf } from '@/lib/serverCopy'
import {
    LoadingSkeleton,
    ProfileSectionSkeleton
} from '@/components/shared/Skeleton'
import { useConfirm } from '@/components/shared/useConfirm'
import { useNoticeStore } from '@/store/noticeStore'
import { EmptyState } from '@/components/shared/EmptyState'

// /friend-profile?memberId=… (친구 목록·회원 검색·친구 요청함·알림에서 진입)
// 친구가 아니어도 열린다. 관계(GET /friends/relation/{id})에 따라 친구 요청·요청 취소·수락·거절 버튼을 보이고,
// 친구 끊기는 친구일 때만 둔다. 친구가 아니라 프로필 상세가 403·404면 넘겨받은 이름·사진과 관계 버튼만 보인다.
export function FriendProfilePage() {
    const [params] = useSearchParams()
    const memberId = Number(params.get('memberId'))
    const validId = Number.isInteger(memberId) && memberId > 0
    const linkState = useLocation()
        .state as Partial<FriendProfileLinkState> | null
    const { data, isLoading, isError, error, refetch } =
        useGetMemberProfileDetail(memberId)
    const articles = useGetArticlesByMember(memberId)
    const profile = data?.data
    const { userId } = useAuthStore()
    const isMe = Number(userId) === memberId
    const relationQuery = useFriendRelation(memberId, validId && !isMe)
    const relationError = apiErrorOf(relationQuery.error)
    // 친구가 아니면 프로필 상세를 막을 수 있다(403·404). 그때는 관계로 판단한다.
    const profileStatus = apiErrorOf(error).status
    const restricted =
        isError && (profileStatus === 403 || profileStatus === 404)
    // 관계 API가 없는 서버(구버전, 404 HTTP_404)에서만 프로필을 받았으면 친구로 본다(예전 동작).
    // 5xx·망 오류는 관계를 모르는 것으로 두어, 친구 아닌 회원에게 '친구 끊기'가 보이지 않게 한다.
    const relationMissingApi =
        relationQuery.isError &&
        relationError.status === 404 &&
        relationError.code !== 'FRIEND_MEMBER_NOT_FOUND'
    const relation =
        relationQuery.data?.data?.relation ??
        (relationMissingApi && profile ? 'FRIEND' : undefined)
    const requestId = relationQuery.data?.data?.requestId ?? null
    const name =
        profile?.userName ||
        (typeof linkState?.nickname === 'string' && linkState.nickname) ||
        '이 회원'
    const photo =
        profile?.profileImageUrl ??
        (typeof linkState?.profileImageUrl === 'string'
            ? linkState.profileImageUrl
            : null)
    const { openReport, reportUi } = useReportFlow()
    const { blockLabel, openBlock, blockUi } = useBlockFlow(
        memberId,
        name,
        (Boolean(profile) || restricted) && !isMe
    )
    // 머리 오른쪽 ⋯: 신고하기·차단하기(내 프로필이면 두지 않는다)
    const { setRightElement, resetHeader } = useHeader()
    useEffect(() => {
        if ((!profile && !restricted) || isMe) return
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
    }, [profile, restricted, isMe, name, memberId, blockLabel])
    useEffect(() => () => resetHeader(), [])
    const navigate = useNavigate()
    const goToFriendList = (toast: string) =>
        navigate('/matching?tab=invitation', {
            replace: true,
            state: { toast }
        })
    // 브라우저 기본 창 대신 앱 확인창·앱 안내(DS-21)
    const { ask, dialog: confirmDialog } = useConfirm()
    const notifyFail = useNoticeStore(state => state.show)
    const unlink = useRemoveFriend(
        () => goToFriendList('친구를 끊었어요.'),
        e =>
            // 이미 친구가 아니면(다른 기기에서 끊음 등) 끊은 것과 같다.
            // 서버에 이 API가 없을 때의 404와 섞이지 않게 오류 코드까지 본다.
            isAxiosError(e) &&
            e.response?.status === 404 &&
            e.response.data?.code === 'FRIEND_NOT_FOUND'
                ? goToFriendList('이미 친구가 아니에요.')
                : notifyFail('친구를 끊지 못했어요. 다시 시도해 주세요.')
    )
    // 확인 창이 닫힌 직후 같은 프레임의 두 번째 누름은 isPending 전에 들어오므로 ref로 막는다
    const submittingRef = useRef(false)
    const handleUnlink = async () => {
        if (submittingRef.current || unlink.isPending || !profile) return
        submittingRef.current = true
        const ok = await ask({
            title: `${name}님과 친구를 끊을까요?`,
            description:
                '서로의 밥 인증이 홈에 보이지 않고 밥약 초대도 할 수 없어요. 상대에게 알림은 가지 않아요.',
            confirmText: '친구 끊기',
            danger: true
        })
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
    // 주소가 잘못됐거나 없는 회원(차단 관계 포함)이면 다시 불러와도 소용없어서 친구 목록으로 안내한다(CE-24).
    // 프로필 404 만으로는 정하지 않는다: 친구가 아니어서 404 일 수 있다. 관계도 못 받았을 때만 없는 회원으로 본다.
    const notFound =
        !validId ||
        relationError.code === 'FRIEND_MEMBER_NOT_FOUND' ||
        (isAxiosError(error) &&
            error.response?.status === 404 &&
            (isMe || relationQuery.isError))

    // 머리에 제목이 없는 화면이라 화면 제목(h1)을 읽기 전용으로 둔다(이름을 못 받았을 때)
    if (notFound)
        return (
            <>
                <h1 className="sr-only">친구 프로필</h1>
                <EmptyState
                    icon="dish"
                    role="alert"
                    className="h-full justify-center"
                    title="회원을 찾을 수 없어요."
                    action={{
                        label: '친구 목록으로',
                        to: '/matching?tab=invitation'
                    }}
                />
            </>
        )
    if (restricted)
        return (
            <div className="relative h-full min-h-full">
                <section className="w-app -ml-20 flex flex-col items-center gap-12 bg-white px-20 py-24">
                    <Avatar
                        url={photo}
                        name={name}
                        className="size-60"
                    />
                    {/* 구분 번호는 제목 밖에 둔다. 제목(이름)만 읽히고, 번호는 바로 뒤에 읽힌다 */}
                    <div className="flex max-w-full flex-wrap items-baseline justify-center gap-x-6">
                        <h1 className="text-title2-bold min-w-0 break-words text-black">
                            {name}
                        </h1>
                        <MemberTag memberId={memberId} />
                    </div>
                    {relation === 'FRIEND' ? (
                        <p className="text-body2-medium text-gray-5 text-center break-keep">
                            프로필을 볼 수 없어요.
                        </p>
                    ) : (
                        <p className="text-body2-medium text-gray-5 text-center break-keep">
                            친구가 되면 프로필과 밥 인증을 볼 수 있어요.
                        </p>
                    )}
                    {relation ? (
                        <RelationButtons
                            memberId={memberId}
                            nickname={name}
                            relation={relation}
                            requestId={requestId}
                        />
                    ) : relationQuery.isError ? (
                        <LoadError
                            className="py-8"
                            text="친구 관계를 불러오지 못했어요."
                            onRetry={() => relationQuery.refetch()}
                        />
                    ) : (
                        <span className="text-body2-medium text-gray-4">
                            불러오는 중…
                        </span>
                    )}
                </section>
                {reportUi}
                {blockUi}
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
            <LoadingSkeleton text="친구 프로필을 불러오는 중…">
                <ProfileSectionSkeleton />
            </LoadingSkeleton>
        )

    const likes = likeLabels(profile)
    const dislikes = dislikeLabels(profile)
    const allergies = allergyLabels(profile)
    return (
        <div className="relative h-full min-h-full">
            {confirmDialog}
            {/* 프로필 섹션 */}
            <ProfileSection
                profileImgUrl={profile.profileImageUrl}
                name={profile.userName}
                description={profile.bio}
                likes={likes}
                dislikes={dislikes}
                allergies={allergies}
                isFriend={true}
                memberId={memberId}
            />
            {/* 친구가 아니면 친구 요청·수락 버튼. 친구면 '친구' 표시(끊기는 맨 아래) */}
            {!isMe && relation && (
                <div className="w-app -ml-20 flex justify-center bg-white px-20 pb-16">
                    <RelationButtons
                        memberId={memberId}
                        nickname={name}
                        relation={relation}
                        requestId={requestId}
                    />
                </div>
            )}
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
            {/* 친구 끊기: 친구일 때만. 자주 쓰지 않는 동작이라 맨 아래 작은 글자 버튼으로 둔다 */}
            {relation === 'FRIEND' && !isMe && (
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
            )}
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
