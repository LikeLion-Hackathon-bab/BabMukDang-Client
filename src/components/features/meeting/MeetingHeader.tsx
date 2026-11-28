import { formatServerMeetingTime } from '@/lib/serverTime'
import { CalendarIcon, LocationWhiteIcon } from '@/assets/icons'
import { TagPerson } from '@/components'
import { MEETING_STEPS, meetingStep } from './meetingStep'

type Meeting = {
    id: number
    participants: { name: string; userId: number }[]
    location: string
    time: string
    restaurant: string
    isCompleted: boolean
    restaurantType: string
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
                        <span className="text-title2-semibold break-keep text-white">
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

                    {/* 오른쪽: 캘린더 아이콘. 360px 미만에서는 제목·참여자 자리를 위해 숨긴다(헤더 높이 고정) */}
                    <CalendarIcon
                        aria-hidden="true"
                        className="shrink-0 max-[359px]:hidden"
                    />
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

                    {/* 진행 상태(F67): 확정 → '약속 잡기', 약속 날 → '만남', 약속 시각이 지나면 → '식사 완료' */}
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
                                    // 이름표가 양 끝 정렬이라 단계 n 의 이름 위치는 (n-1)/(전체-1)
                                    width: `${((step - 1) / (MEETING_STEPS.length - 1)) * 100}%`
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
