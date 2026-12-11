import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { BackIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { FilterList, MeetingCard, MeetingHeader } from '@/components'
import {
    MeetingDetailView,
    MeetingEmptyView,
    upcomingMeeting
} from '@/components/features/meeting'
import { meetingSections } from '@/components/features/meeting/meetingGroups'
import { meetingDetailFromLink } from '@/components/features/meeting/meetingLink'
import { MEETING_FILTER_LIST } from '@/constants/filters'
import { useGetMeetings } from '@/query/meetingQuery'
import { useQuery } from '@tanstack/react-query'
import {
    getMeetingDetail,
    meetingKey,
    type MeetingResponse
} from '@/apis/meeting'

import { useAuthStore } from '@/store'
import { apiErrorOf } from '@/lib/serverCopy'
import { LoadError } from '@/components/shared/LoadState'
import {
    LoadingSkeleton,
    MeetingCardSkeleton,
    SkeletonBlock
} from '@/components/shared/Skeleton'

export function MeetingPage() {
    const { resetHeader, hideHeader, updateHeader } = useHeader()
    const { data: meetings, isLoading, error, refetch } = useGetMeetings()
    const [params, setParams] = useSearchParams()
    const navigate = useNavigate()
    const location = useLocation()
    // 다른 화면에서 넘겨준 안내(예: 끝난 대기실 알림을 눌렀을 때)
    const locState = location.state as {
        notice?: string
        fromList?: boolean
    } | null
    const notice = locState?.notice
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(
        MEETING_FILTER_LIST.find(f => f.key === params.get('filter')) ??
            MEETING_FILTER_LIST[0]
    )
    // 상세는 주소에 둔다(?detail=TYPE:ID, DS-15). 뒤로 가기·스와이프·브라우저 뒤로가 목록으로 돌아오고
    // 새로고침해도 상세가 남는다.
    // 알림은 /meeting?type=ANNOUNCEMENT&id=12 로 연다(Spring MeetingDirectory). 같은 상세로 본다(C-GP1)
    const linkDetail = params.get('detail')
        ? null
        : meetingDetailFromLink(params.get('type'), params.get('id'))
    const detailKey = params.get('detail') ?? linkDetail
    const meetingList = meetings ?? []
    const selected: MeetingResponse | null =
        (detailKey && meetingList.find(m => meetingKey(m) === detailKey)) ||
        null
    const openDetail = (meeting: MeetingResponse) => {
        setListNotice('')
        setDetailNotice('')
        const next = new URLSearchParams(params)
        next.set('detail', meetingKey(meeting))
        navigate({ search: `?${next}` }, { state: { fromList: true } })
    }
    // 목록으로: 목록에서 들어왔으면 한 칸 뒤로, 주소로 바로 들어왔으면 목록으로 바꾼다
    const closeDetail = (opts?: { replace?: boolean }) => {
        setDetailNotice('')
        if (!opts?.replace && locState?.fromList) {
            navigate(-1)
            return
        }
        const next = new URLSearchParams(params)
        next.delete('detail')
        next.delete('type')
        next.delete('id')
        setParams(next, { replace: true })
    }
    // 취소·빠지기 뒤 안내(#331). 상세에서 취소하면 상세에, 빠지면 목록에 보인다.
    const [detailNotice, setDetailNotice] = useState('')
    const [listNotice, setListNotice] = useState('')
    const userId = useAuthStore(state => state.userId)
    const detail = useQuery({
        queryKey: ['meeting-detail', userId, selected && meetingKey(selected)],
        queryFn: () => getMeetingDetail(selected!),
        enabled: Boolean(userId) && selected !== null
    })
    // 알림 주소를 상세 주소(?detail=)로 바꿔 둔다. 그래야 '목록으로'가 type·id 를 남기지 않고 목록을 연다
    useEffect(() => {
        if (!linkDetail) return
        const next = new URLSearchParams(params)
        next.delete('type')
        next.delete('id')
        next.set('detail', linkDetail)
        setParams(next, { replace: true, state: location.state })
    }, [linkDetail])
    // 목록은 머리 없이(본문의 '내 밥약' 제목), 상세는 다른 하위 화면과 같은 공통 머리(뒤로 + 가운데 제목, DS-27)
    const closeRef = useRef(closeDetail)
    closeRef.current = closeDetail
    // 목록을 받기 전에도 주소에 상세가 있으면 머리를 먼저 맞춘다(깜빡임 방지)
    const showingDetail = Boolean(detailKey)
    const applyHeader = () => {
        if (!showingDetail) {
            hideHeader()
            return
        }
        updateHeader({
            visible: true,
            title: '밥약 상세',
            showCenterElement: true,
            showRightButton: false,
            left: (
                <button
                    type="button"
                    aria-label="밥약 목록으로"
                    onClick={() => closeRef.current()}
                    className="relative flex items-center before:absolute before:-inset-10 before:content-['']">
                    <BackIcon strokecolor={COLORS.black} />
                </button>
            )
        })
    }
    useLayoutEffect(applyHeader, [showingDetail])
    useEffect(() => {
        // 다른 화면(알림함 등)에서 바로 상세로 오면 그 화면이 나가며 부르는 resetHeader 가
        // 위 useLayoutEffect 보다 늦게 돌아 제목·'밥약 목록으로' 버튼이 지워진다(C-GP1). 한 번 더 맞춘다
        applyHeader()
        return () => {
            resetHeader()
        }
    }, [])
    // 주소의 밥약이 목록에 없으면(빠졌거나 지워짐) 목록으로 돌리고 알린다
    // 목록을 받은 뒤에만 판단한다(로그인 정보가 없어 쿼리가 꺼진 동안은 기다림)
    const missing = Boolean(detailKey) && meetings !== undefined && !selected
    useEffect(() => {
        if (!missing) return
        setListNotice('이 밥약은 목록에 없어요. 취소됐거나 빠졌을 수 있어요.')
        closeDetail({ replace: true })
    }, [missing])
    if (selected !== null)
        return (
            <MeetingDetailView
                meeting={selected}
                detail={detail.data}
                isLoading={detail.isLoading}
                isError={detail.isError}
                notFound={apiErrorOf(detail.error).status === 404}
                onRetry={() => detail.refetch()}
                notice={detailNotice}
                onCancelDone={outcome => {
                    if (outcome === 'CANCELLED') {
                        setDetailNotice(
                            '밥약을 취소했어요. 함께하던 친구에게 알림이 갔어요.'
                        )
                        return
                    }
                    // 빠진 약속은 내 목록에서 사라진다. 목록에서 들어왔으면 한 칸 뒤로(같은 목록이 두 번 쌓이지 않게),
                    // 주소로 들어왔으면 목록으로 바꾼다.
                    closeDetail()
                    setListNotice(
                        outcome === 'LEFT_AND_CANCELLED'
                            ? '밥약에서 빠졌어요. 남은 사람이 없어 밥약이 취소됐어요.'
                            : '밥약에서 빠졌어요.'
                    )
                }}
            />
        )
    if (isLoading)
        return (
            <LoadingSkeleton
                text="밥약을 불러오는 중…"
                className="flex flex-col gap-16 pt-24">
                <SkeletonBlock className="h-28 w-96" />
                <MeetingCardSkeleton />
            </LoadingSkeleton>
        )
    // 목록을 못 받았을 때도 제목·분류 탭은 그대로 두고 목록 자리에만 다시 불러오기를 보인다(v04)
    const listFailed = Boolean(error) && meetings === undefined
    // 전에 받은 목록이 있으면 목록은 두고, 새로 받지 못했다는 것만 위에 알린다(빠진·취소된 밥약이 남아 보일 수 있어서)
    const refreshFailed = Boolean(error) && meetings !== undefined
    // 헤더는 아직 끝나지 않은 가장 가까운 밥약(19번 F67). 목록이 시각 내림차순이라 마지막 미완료 항목
    const upcoming = upcomingMeeting(meetingList)
    // 예정 탭 맨 위에 참석 확인이 필요한 밥약 묶음(D-02)
    const { pending, list: filtered } = meetingSections(
        meetingList,
        activeFilter.key
    )
    return (
        <div
            className={`flex w-full flex-1 flex-col items-center gap-16 ${
                upcoming ? '' : 'pt-24'
            }`}>
            {upcoming ? (
                <>
                    {/* 다가오는 약속 카드가 제목 자리를 차지할 때도 화면 제목은 남긴다(A5) */}
                    <h1 className="sr-only">내 밥약</h1>
                    <MeetingHeader
                        meeting={upcoming}
                        onClick={() => openDetail(upcoming)}
                    />
                </>
            ) : (
                <h1 className="text-title2-semibold self-start text-black">
                    내 밥약
                </h1>
            )}

            {(listNotice || notice) && (
                <p
                    role="status"
                    className="rounded-12 text-body2-medium text-gray-7 w-full bg-white px-16 py-12 break-keep">
                    {listNotice || notice}
                </p>
            )}

            <FilterList
                filterList={MEETING_FILTER_LIST}
                ariaLabel="밥약 분류"
                activeFilter={activeFilter}
                setActiveFilter={setActiveFilter}
                className="self-start"
            />

            {pending.length > 0 && (
                <section
                    aria-labelledby="meeting-pending-title"
                    className="flex w-full flex-col gap-12">
                    <div className="flex flex-col gap-2">
                        <h2
                            id="meeting-pending-title"
                            className="text-body1-semibold text-black">
                            참석 확인이 필요해요
                        </h2>
                        <p className="text-caption-medium text-gray-6 break-keep">
                            밥약 시각부터 24시간 안에 남겨 주세요. 두 명 이상
                            남기면 함께 먹은 밥약으로 기록돼요.
                        </p>
                    </div>
                    {pending.map(meeting => (
                        <MeetingCard
                            key={meetingKey(meeting)}
                            meeting={meeting}
                            onClick={() => openDetail(meeting)}
                        />
                    ))}
                </section>
            )}

            <div className="flex w-full flex-col gap-16">
                {pending.length > 0 && (
                    <h2 className="sr-only">{activeFilter.label}</h2>
                )}
                {listFailed && (
                    <LoadError
                        text="밥약을 불러오지 못했어요."
                        onRetry={() => refetch()}
                    />
                )}
                {refreshFailed && (
                    <LoadError
                        text="밥약을 새로 불러오지 못했어요. 아래 목록은 최신이 아닐 수 있어요."
                        onRetry={() => refetch()}
                        className="py-12"
                    />
                )}
                {/* 빈 상태(19번 V1·V2): 밥약이 하나도 없을 때와 고른 분류에 없을 때 */}
                {!listFailed && filtered.length === 0 && (
                    <MeetingEmptyView
                        title={
                            meetingList.length === 0
                                ? '아직 확정된 밥약이 없어요'
                                : activeFilter.key === 'past'
                                  ? '지난 밥약이 없어요'
                                  : '예정된 밥약이 없어요'
                        }
                        description={
                            meetingList.length === 0
                                ? '매칭에서 공고에 참여하거나 친구를 초대해 보세요.'
                                : undefined
                        }
                        action={
                            meetingList.length === 0
                                ? { label: '매칭 보러 가기', to: '/matching' }
                                : undefined
                        }
                    />
                )}
                {filtered.map(meeting => (
                    <MeetingCard
                        key={meetingKey(meeting)}
                        meeting={meeting}
                        onClick={() => openDetail(meeting)}
                    />
                ))}
            </div>
        </div>
    )
}
