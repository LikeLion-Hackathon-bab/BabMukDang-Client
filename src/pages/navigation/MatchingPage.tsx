import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { ActionToast } from '@/components/features/profile/ActionToast'
import {
    TabHeader,
    AnnouncementCarousel,
    InvitationToggleButton,
    RecieveInvitationList,
    AnnouncementBottomSheet,
    FriendListSection
} from '@/components'
import { useGetAnnouncement, useGetAnnouncements } from '@/query'
import {
    endedPostNotice,
    endedRequestsNotice,
    postIdParam
} from '@/components/features/matching/announcement/seatAlert'
import { useAuthStore } from '@/store'
import {
    useGetInvitations,
    useGetSentInvitations
} from '@/query/invitationQuery'
import { SentInvitationList } from '@/components/features/matching/invitation/SentInvitationList'
import { useFriendMeals } from '@/query/friendsQuery'
import { FriendDiscoverySection } from '@/components/features/friend'
import { LoadError } from '@/components/shared/LoadState'
import {
    AnnouncementCardSkeleton,
    ListRowSkeleton,
    LoadingSkeleton
} from '@/components/shared/Skeleton'

export function MatchingPage() {
    const [params, setParams] = useSearchParams()
    const location = useLocation()
    const navigate = useNavigate()
    const [leaveToast, setLeaveToast] = useState<string | null>(
        () => (location.state as { toast?: string } | null)?.toast ?? null
    )
    // 탭을 주소(?tab=)에 둔다. 초대장을 보내고 돌아오거나 뒤로 가기로 와도 보던 탭이 남는다.
    const activeTab: 'announcement' | 'invitation' =
        params.get('tab') === 'invitation' ? 'invitation' : 'announcement'
    const setActiveTab = (tab: 'announcement' | 'invitation') =>
        setParams(tab === 'invitation' ? { tab } : {}, {
            replace: true,
            // 지난 안내(state.toast)는 이미 화면 상태로 옮겼다. 기록에 남기면 돌아올 때 다시 뜬다.
            state: null
        })
    const { resetHeader, setTitle, showCenterElement, hideLeftButton } =
        useHeader()

    const tabs = [
        { key: 'announcement', label: '공고' },
        { key: 'invitation', label: '초대장' }
    ]
    useEffect(() => {
        setTitle('매칭')
        showCenterElement()
        hideLeftButton()
        return () => {
            resetHeader()
        }
    }, [])

    return (
        <div className="w-app absolute top-0 left-0 flex h-full flex-col">
            {/* 대기실에서 나오거나 방이 닫혀 이동해 왔을 때 안내(F46) */}
            <ActionToast
                message={leaveToast}
                onClose={() => {
                    setLeaveToast(null)
                    navigate(location.pathname + location.search, {
                        replace: true,
                        state: null
                    })
                }}
            />
            <TabHeader
                tabs={tabs}
                ariaLabel="매칭 종류"
                activeTab={activeTab}
                onTabChange={tab =>
                    setActiveTab(tab as 'announcement' | 'invitation')
                }
            />
            {activeTab === 'announcement' ? (
                <AnnouncementTab
                    focusPostId={postIdParam(params.get('post'))}
                    requestsPostId={postIdParam(params.get('requests'))}
                />
            ) : (
                <InvitationTab />
            )}
        </div>
    )
}

function AnnouncementTab({
    focusPostId,
    requestsPostId
}: {
    // 알림에서 들어온 공고(E2E-12 ?post=, ?requests=)
    focusPostId: number | null
    requestsPostId: number | null
}) {
    const userId = useAuthStore(state => state.userId)
    const {
        data: announcements = [],
        isLoading,
        error,
        refetch
    } = useGetAnnouncements()
    // 내 공고 시트는 모집 중인 내 공고만 다룬다. 다 차서 마감된 내 공고가 목록에 있어도(includeFull)
    // 새 공고를 올릴 수 있어야 한다(예전에는 마감되면 목록에서 빠졌다)
    const myAnnouncements =
        announcements.find(
            post =>
                post.author.authorId === Number(userId) &&
                (!post.status || post.status === 'OPEN')
        ) ?? null
    // 목록(모집 중만)에 없는 공고면 하나만 불러와 왜 없는지 알려 준다
    const missing =
        !isLoading &&
        !error &&
        focusPostId !== null &&
        !announcements.some(a => a.postId === focusPostId)
    // 신청 알림으로 왔는데 모집 중인 내 공고가 아니면(마감·만료·취소 뒤 남은 알림, V-05) 그 공고를 불러와 왜 볼 게 없는지 알린다
    const staleRequests =
        !isLoading &&
        !error &&
        !missing &&
        requestsPostId !== null &&
        requestsPostId !== myAnnouncements?.postId
    const lookupId = missing
        ? focusPostId
        : staleRequests
          ? requestsPostId
          : null
    const single = useGetAnnouncement(lookupId ?? undefined)
    const [dismissed, setDismissed] = useState<number | null>(null)
    const endedNotice =
        lookupId !== null && dismissed !== lookupId && !single.isLoading
            ? staleRequests
                ? endedRequestsNotice(single.data)
                : single.data && single.data.status === 'OPEN'
                  ? null
                  : endedPostNotice(single.data)
            : null
    if (isLoading)
        return (
            // 바탕색은 바깥에 둬서 처음부터 보이고, 카드 자리만 늦게 나타난다
            <div className="bg-primary-100 flex flex-1 flex-col justify-center py-56">
                <LoadingSkeleton text="공고를 불러오는 중…">
                    <AnnouncementCardSkeleton />
                </LoadingSkeleton>
            </div>
        )
    // 이미 받은 목록이 있으면 뒤에서 다시 불러오다 실패해도 목록을 그대로 둔다
    if (error && announcements.length === 0)
        return (
            <LoadError
                text="공고를 불러오지 못했어요."
                onRetry={() => refetch()}
            />
        )
    return (
        // 아래 여백 = 하단 내비 + 접힌 공고 시트가 보이는 높이(75px) + 16px. 카드가 길거나 화면이 작아도
        // 끝까지 내리면 참여하기가 시트 위에 온다. 가운데 정렬은 my-auto로 해서 넘칠 때 위쪽이 잘리지 않는다(MB-03).
        <div className="bg-primary-100 flex flex-1 flex-col pt-16 pb-[calc(var(--bottom-nav-height,5.625rem)+75px+16px)]">
            <div className="my-auto flex flex-col">
                {/* 피그마 1356:6026: 카드 위 검정 말풍선(아래 꼬리) */}
                <div className="mb-16 flex justify-center px-20">
                    <p className="rounded-4 bg-gray-8 text-caption-medium relative px-10 py-6 text-center break-keep text-white after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-6 after:border-t-6 after:border-x-transparent after:border-t-[var(--color-gray-8)] after:content-['']">
                        친구들과 즉흥적인 만남을 시작해 보아요!
                    </p>
                </div>
                <ActionToast
                    message={endedNotice}
                    onClose={() => setDismissed(lookupId)}
                    durationMs={5000}
                />
                <AnnouncementCarousel
                    announcements={announcements}
                    focusPostId={focusPostId}
                />
                <AnnouncementBottomSheet
                    isAdd={myAnnouncements === null}
                    myAnnouncement={myAnnouncements || null}
                    openRequests={
                        requestsPostId !== null &&
                        requestsPostId === myAnnouncements?.postId
                    }
                />
            </div>
        </div>
    )
}

function InvitationTab() {
    // 불러오는 중이나 실패를 "아직 없어요"로 보여 주지 않는다(CE-13).
    const invitations = useGetInvitations()
    const sent = useGetSentInvitations()
    const friendMeals = useFriendMeals()
    return (
        <div className="flex flex-col gap-40 px-20 pt-18 pb-90">
            {/* 식사 상태 토글 버튼 */}
            <div className="flex flex-col gap-16">
                <InvitationToggleButton />
                {invitations.isLoading ? (
                    <LoadingSkeleton text="초대장을 불러오는 중…">
                        <ListRowSkeleton rows={2} />
                    </LoadingSkeleton>
                ) : invitations.isError && !invitations.data ? (
                    <LoadError
                        text="초대장을 불러오지 못했어요."
                        onRetry={() => invitations.refetch()}
                    />
                ) : (
                    <RecieveInvitationList
                        invitations={invitations.data?.data || []}
                    />
                )}
                {/* 보낸 초대장: 대기 중 취소, 끝난 초대 다시 보내기(TimeToEat #344) */}
                {sent.isLoading ? (
                    <LoadingSkeleton text="보낸 초대장을 불러오는 중…">
                        <ListRowSkeleton rows={1} />
                    </LoadingSkeleton>
                ) : sent.isError && !sent.data ? (
                    <LoadError
                        text="보낸 초대장을 불러오지 못했어요."
                        onRetry={() => sent.refetch()}
                    />
                ) : (
                    <SentInvitationList invitations={sent.data?.data || []} />
                )}
            </div>
            <div className="flex flex-col items-center justify-center gap-24 pb-10">
                {/* 친구 찾기·받은 요청·알 수도 있는 친구 */}
                <FriendDiscoverySection />
                {friendMeals.isLoading ? (
                    <LoadingSkeleton text="친구 목록을 불러오는 중…">
                        <ListRowSkeleton />
                    </LoadingSkeleton>
                ) : friendMeals.isError && !friendMeals.data ? (
                    <LoadError
                        text="친구 목록을 불러오지 못했어요."
                        onRetry={() => friendMeals.refetch()}
                    />
                ) : (
                    <FriendListSection
                        friendList={friendMeals.data?.data || []}
                    />
                )}
            </div>
        </div>
    )
}
