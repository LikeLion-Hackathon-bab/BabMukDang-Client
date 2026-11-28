import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { FilterList, MeetingCard, MeetingHeader } from '@/components'
import { MEETING_FILTER_LIST } from '@/constants/filters'
import { useGetMeetings } from '@/query/meetingQuery'
import { useQuery } from '@tanstack/react-query'
import {
    getMeetingDetail,
    meetingKey,
    type MeetingResponse
} from '@/apis/meeting'

import { useAuthStore } from '@/store'

export function MeetingPage() {
    const { resetHeader, hideHeader } = useHeader()
    const { data: meetings, isLoading, error, refetch } = useGetMeetings()
    const [params] = useSearchParams()
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(
        MEETING_FILTER_LIST.find(f => f.key === params.get('filter')) ??
            MEETING_FILTER_LIST[0]
    )
    const [selected, setSelected] = useState<MeetingResponse | null>(null)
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
            <main className="flex flex-col gap-16 py-20">
                <button
                    className="text-body2-semibold text-gray-6 min-h-44 self-start"
                    onClick={() => setSelected(null)}>
                    밥약 목록으로
                </button>
                <h1 className="text-title2-semibold text-black">밥약 상세</h1>
                {detail.isLoading && (
                    <p className="text-body2-medium text-gray-5">
                        불러오는 중…
                    </p>
                )}
                {detail.isError && (
                    <button
                        className="rounded-12 text-body2-semibold text-gray-7 min-h-44 bg-white px-16"
                        onClick={() => detail.refetch()}>
                        상세 다시 불러오기
                    </button>
                )}
                {detail.data && (
                    <section className="rounded-12 shadow-drop-1 flex flex-col gap-8 bg-white p-16 break-words">
                        <h2 className="text-title2-semibold text-black">
                            {detail.data.restaurant}
                        </h2>
                        <p className="text-body2-medium text-gray-7">
                            {detail.data.location} · {detail.data.time}
                        </p>
                        <p className="text-caption-medium text-gray-6">
                            {detail.data.participants
                                .map(person => person.name)
                                .join(', ')}
                        </p>
                    </section>
                )}
            </main>
        )
    if (isLoading) return <p>밥약을 불러오는 중…</p>
    if (error)
        return <button onClick={() => refetch()}>밥약 다시 불러오기</button>
    if (!meetingList.length) return <p>아직 확정된 밥약이 없어요.</p>
    return (
        <div className="flex w-full flex-1 flex-col items-center gap-16 pt-303">
            {/* MeetingHeader */}
            <MeetingHeader meeting={meetingList[0]} />

            <FilterList
                filterList={MEETING_FILTER_LIST}
                ariaLabel="밥약 분류"
                activeFilter={activeFilter}
                setActiveFilter={setActiveFilter}
                className="self-start"
            />

            <div className="flex w-full flex-col gap-16">
                {(meetingList || [])
                    .filter(
                        meeting =>
                            (activeFilter.key === 'recent' &&
                                !meeting.isCompleted) ||
                            (activeFilter.key === 'past' && meeting.isCompleted)
                    )
                    .map(meeting => (
                        <MeetingCard
                            key={meetingKey(meeting)}
                            meeting={meeting}
                            onClick={() => {
                                setSelected(meeting)
                            }}
                        />
                    ))}
            </div>
        </div>
    )
}
