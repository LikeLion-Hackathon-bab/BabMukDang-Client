import { useEffect, useState } from 'react'
import { useLocation, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { FilterList, MeetingCard, MeetingHeader } from '@/components'
import {
    MeetingDetailView,
    MeetingEmptyView,
    upcomingMeeting
} from '@/components/features/meeting'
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
import {
    LoadingSkeleton,
    MeetingCardSkeleton,
    SkeletonBlock
} from '@/components/shared/Skeleton'

export function MeetingPage() {
    const { resetHeader, hideHeader } = useHeader()
    const { data: meetings, isLoading, error, refetch } = useGetMeetings()
    const [params] = useSearchParams()
    // 다른 화면에서 넘겨준 안내(예: 끝난 대기실 알림을 눌렀을 때)
    const notice = (useLocation().state as { notice?: string } | null)?.notice
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(
        MEETING_FILTER_LIST.find(f => f.key === params.get('filter')) ??
            MEETING_FILTER_LIST[0]
    )
    const [selected, setSelected] = useState<MeetingResponse | null>(null)
    // 취소·빠지기 뒤 안내(#331). 상세에서 취소하면 상세에, 빠지면 목록에 보인다.
    const [detailNotice, setDetailNotice] = useState('')
    const [listNotice, setListNotice] = useState('')
    const userId = useAuthStore(state => state.userId)
    const detail = useQuery({
        queryKey: ['meeting-detail', userId, selected],
        queryFn: () => getMeetingDetail(selected!),
        enabled: Boolean(userId) && selected !== null
    })
    const meetingList = meetings ?? []
    useEffect(() => {
        hideHeader()
        return () => {
            resetHeader()
        }
    }, [])
    if (selected !== null)
        return (
            <MeetingDetailView
                meeting={selected}
                detail={detail.data}
                isLoading={detail.isLoading}
                isError={detail.isError}
                notFound={apiErrorOf(detail.error).status === 404}
                onRetry={() => detail.refetch()}
                onBack={() => {
                    setDetailNotice('')
                    setSelected(null)
                }}
                notice={detailNotice}
                onCancelDone={outcome => {
                    if (outcome === 'CANCELLED') {
                        setDetailNotice(
                            '약속을 취소했어요. 함께하던 친구에게 알림이 갔어요.'
                        )
                        return
                    }
                    // 빠진 약속은 내 목록에서 사라진다
                    setDetailNotice('')
                    setSelected(null)
                    setListNotice(
                        outcome === 'LEFT_AND_CANCELLED'
                            ? '약속에서 빠졌어요. 남은 사람이 없어 약속이 취소됐어요.'
                            : '약속에서 빠졌어요.'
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
    if (error)
        return (
            <button
                type="button"
                className="rounded-12 text-body2-semibold text-gray-7 mt-40 min-h-44 w-full bg-white px-16"
                onClick={() => refetch()}>
                밥약을 불러오지 못했어요. 다시 불러오기
            </button>
        )
    // 헤더는 아직 끝나지 않은 가장 가까운 밥약(19번 F67). 목록이 시각 내림차순이라 마지막 미완료 항목
    const upcoming = upcomingMeeting(meetingList)
    const filtered = meetingList.filter(
        meeting =>
            (activeFilter.key === 'recent' && !meeting.isCompleted) ||
            (activeFilter.key === 'past' && meeting.isCompleted)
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
                        onClick={() => {
                            setListNotice('')
                            setDetailNotice('')
                            setSelected(upcoming)
                        }}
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

            <div className="flex w-full flex-col gap-16">
                {/* 빈 상태(19번 V1·V2): 밥약이 하나도 없을 때와 고른 분류에 없을 때 */}
                {filtered.length === 0 && (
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
                        onClick={() => {
                            setListNotice('')
                            setDetailNotice('')
                            setSelected(meeting)
                        }}
                    />
                ))}
            </div>
        </div>
    )
}
