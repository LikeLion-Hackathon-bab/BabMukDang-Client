import type { PlaceRef } from '@/lib/placeRef'
import { client } from './client'
import { BaseResponse } from './dto'

export interface MeetingParticipant {
    userId: number
    name: string
    // 사진이 없는 회원은 키가 빠진다(Spring ApiResponse NON_NULL)
    profileImageUrl?: string | null
    // 참석을 확인했으면 true(TimeToEat #345). 약속 시각 전에는 null, 옛 서버에는 없다.
    // 못 갔다고 남긴 것과 확인 안 한 것은 둘 다 false라 다른 사람에게 노쇼로 보이지 않는다.
    attended?: boolean | null
}

// 약속 완료 상태(TimeToEat #345). 약속 시각부터 24시간 동안 참가자가 자기 참석을 남기고, 두 명 이상 확인하면 완료.
export type MeetingCompletion =
    | 'UPCOMING'
    | 'COMPLETION_PENDING'
    | 'COMPLETED'
    | 'NOT_COMPLETED'
    | 'CANCELLED'
export type MyAttendance = 'ATTENDED' | 'ABSENT'

// 확정한 식당 위치(지도용). 좌표를 저장하기 전에 확정된 밥약과 옛 서버에는 없다(null).
// 확정 밥약의 장소 참조(TimeToEat #484, C-KP1). 카카오 이름·좌표는 없다. 화면이 ref 로 다시 찾는다
export interface MeetingPlace {
    placeId?: string | null
    placeUrl?: string | null
    locationRef?: PlaceRef | null
    restaurantRef?: PlaceRef | null
}

export interface MeetingResponse {
    id: number
    participants: MeetingParticipant[]
    location: string
    time: string
    restaurant: string
    // 약속 시각이 지났거나 취소됨
    isCompleted: boolean
    restaurantType: string
    // 공고·초대 밥약 구분과 상세 경로(contracts/invitation-result.md §3). 옛 서버에는 없다.
    // INVITATION_GROUP: 그룹 초대 밥약(TimeToEat #399, 상세 /meetings/invitation-groups/{id})
    type?: 'ANNOUNCEMENT' | 'INVITATION' | 'INVITATION_GROUP'
    detailPath?: string
    // 약속 취소·빠지기(TimeToEat #331). 옛 서버에는 없다(없으면 확정된 약속으로 보고 버튼을 내지 않는다).
    status?: 'CONFIRMED' | 'CANCELLED'
    canCancel?: boolean
    canLeave?: boolean
    // 참석 확인(TimeToEat #345). 옛 서버에는 없다(없으면 참석 확인 칸을 내지 않는다).
    completion?: MeetingCompletion
    myAttendance?: MyAttendance | null
    canConfirmAttendance?: boolean
    // 확인 마감(오프셋 포함 ISO 8601)
    attendanceDeadline?: string
    attendedCount?: number
    place?: MeetingPlace | null
}

export interface AttendanceResult {
    myAttendance: MyAttendance
    completion: MeetingCompletion
    attendedCount: number
}

export const isCancelledMeeting = (meeting: Pick<MeetingResponse, 'status'>) =>
    meeting.status === 'CANCELLED'

// CANCELLED: 취소됨. LEFT: 내가 빠짐. LEFT_AND_CANCELLED: 내가 빠져 올린 사람만 남아 약속도 취소됨.
export type MeetingCancelOutcome = 'CANCELLED' | 'LEFT' | 'LEFT_AND_CANCELLED'

// 목록 key·상세 조회용 식별자. 공고와 초대가 같은 id를 쓸 수 있어 type을 붙인다.
export const meetingKey = (meeting: Pick<MeetingResponse, 'id' | 'type'>) =>
    `${meeting.type ?? 'ANNOUNCEMENT'}:${meeting.id}`

// detailPath(예: /meetings/invitations/37)를 그대로 쓰고, 없으면(옛 서버) 공고 경로
const meetingPath = (meeting: Pick<MeetingResponse, 'id' | 'detailPath'>) =>
    meeting.detailPath?.startsWith('/meetings/')
        ? meeting.detailPath
        : `/meetings/${meeting.id}`

export const getMeetingDetail = async (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>
): Promise<MeetingResponse> => {
    const response = await client.get<BaseResponse<MeetingResponse>>(
        `${import.meta.env.VITE_BASE_API_URL}${meetingPath(meeting)}`
    )
    return response.data.data
}

// 상세 경로 뒤에 동작을 붙인다: /meetings/5/cancel, /meetings/invitations/37/cancel
const postMeetingAction = async (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>,
    action: 'cancel' | 'leave',
    body?: { note: MeetingCancelNote }
): Promise<MeetingCancelOutcome> => {
    const response = await client.post<
        BaseResponse<{ outcome: MeetingCancelOutcome }>
    >(
        `${import.meta.env.VITE_BASE_API_URL}${meetingPath(meeting)}/${action}`,
        body
    )
    return response.data.data.outcome
}

// 약속을 취소한 이유(D-12, TimeToEat CancelNote). 함께하는 사람의 취소 알림 끝에 붙는다. 고르지 않아도 된다
export const MEETING_CANCEL_NOTES = [
    { code: 'SCHEDULE', label: '갑자기 일정이 생겼어요' },
    { code: 'HEALTH', label: '몸이 좋지 않아요' },
    { code: 'PLACE_TIME', label: '장소나 시간이 맞지 않아요' },
    { code: 'PEOPLE', label: '함께할 사람이 줄었어요' }
] as const
export type MeetingCancelNote = (typeof MEETING_CANCEL_NOTES)[number]['code']

// 약속 취소: 공고 밥약은 올린 사람, 초대 밥약은 두 사람 누구나, 그룹 초대 밥약은 보낸 사람
export const cancelMeeting = (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>,
    note?: MeetingCancelNote
) => postMeetingAction(meeting, 'cancel', note ? { note } : undefined)

// 약속에서 빠지기: 공고 밥약 참여자만
export const leaveMeeting = (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>
) => postMeetingAction(meeting, 'leave')

export const getMeetings = async (): Promise<
    BaseResponse<MeetingResponse[]>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/meetings`
    )
    return res.data
}

// 내 참석 여부만 남긴다(남의 참석은 보낼 칸이 없다). 기간 안에서는 다시 보내 바꿀 수 있다.
export const confirmAttendance = async (
    meeting: Pick<MeetingResponse, 'id' | 'detailPath'>,
    attended: boolean
): Promise<AttendanceResult> => {
    const response = await client.post<BaseResponse<AttendanceResult>>(
        `${import.meta.env.VITE_BASE_API_URL}${meetingPath(meeting)}/attendance`,
        { attended }
    )
    return response.data.data
}

// 대기실 재촉 알림(C-UX12). 아직 준비하지 않은 친구에게 "기다리고 있어요" 알림을 보낸다.
// 같은 사람에게는 누가 보내든 5분에 한 번만 간다. sent: 보낸 수, waiting: 방금 받아 건너뛴 수
export type WaitingRoomKind = 'announcement' | 'invitation' | 'group'
export type NudgeResult = { sent: number; waiting: number }
export const nudgeWaitingFriends = async (
    kind: WaitingRoomKind,
    roomId: number,
    targets: number[]
): Promise<NudgeResult> => {
    const response = await client.post<BaseResponse<NudgeResult>>(
        `${import.meta.env.VITE_BASE_API_URL}/meetings/waiting/${kind}/${roomId}/nudge`,
        { targets }
    )
    return response.data.data
}

// 재촉 결과 안내 문구
export const nudgeResultCopy = ({ sent, waiting }: NudgeResult) => {
    if (sent > 0) return `${sent}명에게 알림을 보냈어요.`
    if (waiting > 0)
        return '방금 알림을 받은 친구예요. 5분 뒤에 다시 보낼 수 있어요.'
    return '알림을 보낼 친구가 없어요.'
}
