import { formatServerMeetingTime } from '@/lib/serverTime'
import { CalendarIcon, LocationWhiteIcon } from '@/assets/icons'
import { TagPerson } from '@/components'

type Meeting = {
    id: number
    participants: { name: string; userId: number }[]
    location: string
    time: string
    restaurant: string
    isCompleted: boolean
    restaurantType: string
}
const MEETING_STEPS = ['매칭', '약속 잡기', '만남', '식사 완료'] as const

// 목록의 밥약은 모두 확정된 것(매칭·약속 잡기 끝). 끝난 밥약(isCompleted)이면 식사 완료까지.
export function meetingStep(meeting: Pick<Meeting, 'isCompleted'>) {
    return meeting.isCompleted ? 4 : 2
}

export function MeetingHeader({ meeting }: { meeting: Meeting }) {
    const step = meetingStep(meeting)
    return (
        <div className="absolute top-0 left-0 flex h-287 w-screen flex-col items-center justify-end gap-10 bg-gradient-to-b from-[#FFAE93] to-[#FF7546] px-20 pb-16">
            {/* 상단 섹션 */}
            <div className="flex w-full flex-col gap-32">
                {/* 제목과 참여자 태그, 캘린더 아이콘 */}
                <div className="flex w-full items-center justify-between">
                    {/* 왼쪽: 제목과 참여자 태그 */}
                    <div className="flex min-w-0 flex-col gap-12">
                        {/* 메인 제목 */}
                        <span className="text-title2-semibold text-white">
                            곧 다가오는 약속이에요.
                            <br />
                            잊지말고 참여해주세요!
                        </span>

                        {/* 참여자 태그들 */}
                        <div className="flex flex-wrap items-center gap-8">
                            {meeting.participants.map((participant, idx) => (
                                <TagPerson
                                    key={idx}
                                    name={participant.name}
                                    orange={true}
                                />
                            ))}
                        </div>
                    </div>

                    {/* 오른쪽: 캘린더 아이콘 */}
                    <CalendarIcon />
                </div>

                {/* 하단 섹션 */}
                <div className="flex w-full flex-col gap-12">
                    {/* 위치와 시간 정보 */}
                    <div className="flex w-full items-center justify-between gap-16">
                        {/* 위치 정보 */}
                        <div className="flex min-w-0 items-start gap-4 [&>svg]:shrink-0">
                            <LocationWhiteIcon />
                            <span className="text-caption-medium text-gray-1 min-w-0 break-words">
                                {meeting.location}
                            </span>
                        </div>

                        {/* 시간 정보 */}
                        <span className="text-caption-medium text-primary-200 shrink-0">
                            {formatServerMeetingTime(meeting.time)}
                        </span>
                    </div>

                    {/* 진행 상태(19번 F67): 확정된 밥약은 '약속 잡기'까지, 끝난 밥약은 '식사 완료'까지 */}
                    <div className="flex w-full flex-col items-end justify-center gap-6">
                        <div
                            role="progressbar"
                            aria-label="밥약 진행 상태"
                            aria-valuemin={1}
                            aria-valuemax={MEETING_STEPS.length}
                            aria-valuenow={step}
                            aria-valuetext={MEETING_STEPS[step - 1]}
                            className="bg-gray-2 rounded-5 flex h-7 w-full items-center">
                            <div
                                className="bg-gray-7 rounded-5 h-9 transition-all"
                                style={{
                                    width: `${(step / MEETING_STEPS.length) * 100}%`
                                }}
                            />
                        </div>
                        <div className="flex w-full justify-between">
                            {MEETING_STEPS.map((label, i) => (
                                <span
                                    key={label}
                                    className={`text-caption-10 ${
                                        i < step
                                            ? 'text-gray-7'
                                            : 'text-primary-200'
                                    }`}>
                                    {label}
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}
