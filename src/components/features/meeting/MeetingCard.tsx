import { useState } from 'react'
import { isCancelledMeeting, type MeetingResponse } from '@/apis/meeting'
import { LocationGrayIcon, ProfileDefaultIcon } from '@/assets/icons'
import { formatMeetingClock, formatMeetingDate } from './meetingTime'

const MAX_AVATARS = 3

// 참여자 사진 겹침 + 인원 수(시안 1881:12892).
// 사진(profileImageUrl)이 없거나 불러오지 못하면 기본 아바타를 쓴다.
function ParticipantAvatar({
    url,
    className
}: {
    url?: string | null
    className: string
}) {
    const [broken, setBroken] = useState(false)
    if (!url || broken) return <ProfileDefaultIcon className={className} />
    return (
        <img
            src={url}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
            className={`object-cover ${className}`}
        />
    )
}

function MeetingParticipants({
    participants
}: {
    participants: MeetingResponse['participants']
}) {
    if (participants.length === 0) return null
    return (
        <span className="flex shrink-0 items-center gap-4">
            <span
                aria-hidden="true"
                className="flex items-center">
                {participants.slice(0, MAX_AVATARS).map((person, i) => (
                    <ParticipantAvatar
                        // 주소가 바뀌면 새로 그려 실패 상태를 지운다
                        key={`${person.userId}-${person.profileImageUrl ?? ''}`}
                        url={person.profileImageUrl}
                        className={`h-20 w-20 rounded-full ring-2 ring-white ${
                            i > 0 ? '-ml-6' : ''
                        }`}
                    />
                ))}
            </span>
            <span
                aria-hidden="true"
                className="text-caption-medium text-gray-5">
                · {participants.length}
            </span>
            <span className="sr-only">
                참여자 {participants.length}명:{' '}
                {participants.map(person => person.name).join(', ')}
            </span>
        </span>
    )
}

// 참석 확인(#345) 표시: 내가 아직 안 남겼고 기간 안이면 '참석 확인', 완료면 '함께 먹음'.
function AttendanceBadge({ meeting }: { meeting: MeetingResponse }) {
    // 글자는 primary-800(primary-200 위 6.3:1). primary-700 은 4.1:1 로 12px 글자 기준 4.5:1 에 못 미쳤다(C-FU4, #404 와 같은 쌍)
    if (meeting.canConfirmAttendance && !meeting.myAttendance)
        return (
            <span className="text-caption-medium text-primary-800 bg-primary-200 shrink-0 rounded-full px-8 py-2">
                참석 확인
            </span>
        )
    if (meeting.completion === 'COMPLETED')
        return (
            <span className="text-caption-medium text-gray-7 bg-gray-2 shrink-0 rounded-full px-8 py-2">
                함께 먹음
            </span>
        )
    return null
}

// 왼쪽 날짜 칸(날짜·시간) + 점선 + 오른쪽 내용(식당, 참여자, 장소). 헤더의 다가오는 약속 카드와 목록 카드가 같이 쓴다.
export function MeetingSummary({ meeting }: { meeting: MeetingResponse }) {
    const clock = formatMeetingClock(meeting.time)
    return (
        <span className="flex w-full items-stretch text-left">
            <span className="flex w-88 shrink-0 flex-col items-center justify-center gap-12 py-16">
                <span className="text-body2-semibold text-black">
                    {formatMeetingDate(meeting.time)}
                </span>
                {clock && (
                    <span className="text-body2-semibold text-black">
                        {clock}
                    </span>
                )}
            </span>
            <span
                aria-hidden="true"
                className="border-gray-2 my-8 border-l border-dashed"
            />
            <span className="flex min-w-0 flex-1 flex-col justify-center gap-12 px-16 py-16">
                <span className="flex min-w-0 items-center gap-8">
                    <strong className="text-body1-semibold line-clamp-2 min-w-0 text-black">
                        {meeting.restaurant}
                    </strong>
                    {isCancelledMeeting(meeting) && (
                        <span className="text-caption-medium text-gray-7 bg-gray-2 shrink-0 rounded-full px-8 py-2">
                            취소됨
                        </span>
                    )}
                    <AttendanceBadge meeting={meeting} />
                    <MeetingParticipants participants={meeting.participants} />
                </span>
                <span className="flex min-w-0 items-start gap-4 [&>svg]:shrink-0">
                    <LocationGrayIcon />
                    <span className="sr-only">장소</span>
                    <span className="text-caption-medium text-gray-6 line-clamp-2 min-w-0">
                        {meeting.location}
                    </span>
                </span>
            </span>
        </span>
    )
}

// 목록 카드. 눌러서 상세(F66)를 연다.
// 시안의 '채팅방 입장' 버튼은 밥약 채팅이 확정 기능에 없어(F56 그룹 채팅은 조율방 안에서만) 두지 않는다.
export function MeetingCard({
    meeting,
    onClick
}: {
    meeting: MeetingResponse
    onClick: () => void
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="rounded-12 shadow-drop-1 flex w-full bg-white">
            <MeetingSummary meeting={meeting} />
        </button>
    )
}
