import { client } from './client'
import { BaseResponse } from './dto'

export interface InvitationPostRequest {
    inviteeId: {
        id: number
    }
    message: string
}

export interface InvitationResponse {
    invitationId: number
    inviterName: string
    inviterProfileImageUrl?: string
    // Spring 목록 응답에 message가 추가되어야 채워진다.
    message?: string
    // 응답 마감(보낸 뒤 24시간, TimeToEat #344). 오프셋 없는 KST 문자열
    createdAt?: string
    expiresAt?: string
    // 그룹 초대(TimeToEat #399)면 그룹 id, 1:1 이면 없음
    groupId?: number | null
}

// 초대 상태(TimeToEat #344). 마감이 지난 대기 중 초대는 서버가 EXPIRED로 준다.
export type InvitationStatus =
    | 'PENDING'
    | 'APPROVED'
    | 'REJECTED'
    | 'CANCELLED'
    | 'EXPIRED'

// 내가 보낸 초대 한 건. GET /invitations/sent(최근 30일, 최대 50건)
export interface SentInvitationResponse {
    invitationId: number
    inviteeId: number
    inviteeName: string
    inviteeProfileImageUrl?: string | null
    message?: string
    status: InvitationStatus
    createdAt: string
    expiresAt: string
    // 수락 뒤 약속이 정해졌다(밥약 상세로 간다)
    hasMeeting: boolean
    groupId?: number | null
}

// 초대 한 건. GET /invitations/{id}. 보낸 사람·받은 사람만, 아니면 404
export interface InvitationDetailResponse {
    invitationId: number
    role: 'SENT' | 'RECEIVED'
    inviterId: number
    inviterName: string
    inviterProfileImageUrl?: string | null
    inviteeId: number
    inviteeName: string
    inviteeProfileImageUrl?: string | null
    message?: string
    status: InvitationStatus
    createdAt: string
    expiresAt: string
    hasMeeting: boolean
    groupId?: number | null
}

export const rejectInvitation = async (
    invitationId: number
): Promise<BaseResponse<void>> => {
    const response = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/${invitationId}/reject`
    )
    return response.data
}

export const acceptInvitation = async (
    invitationId: number
): Promise<BaseResponse<void>> => {
    const response = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/${invitationId}/accept`
    )
    return response.data
}

export const sendInvitation = async (
    data: InvitationPostRequest
): Promise<BaseResponse<void>> => {
    const response = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/send`,
        data
    )
    return response.data
}

export const getInvitations = async (): Promise<
    BaseResponse<InvitationResponse[]>
> => {
    const response = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/invitations`
    )
    return response.data
}

export const getSentInvitations = async (): Promise<
    BaseResponse<SentInvitationResponse[]>
> => {
    const response = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/sent`
    )
    return response.data
}

export const getInvitation = async (
    invitationId: number
): Promise<BaseResponse<InvitationDetailResponse>> => {
    const response = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/${invitationId}`
    )
    return response.data
}

// 대기 중 초대는 보낸 사람이 취소한다(TimeToEat #344). 받은 사람이 부르면 403, 마감 지남 409 INVITATION_EXPIRED.
// F46: 수락된 초대 취소·대기실 나가기 (contracts/participation-cancel.md §2). 204(재전송도 204), 404, 409
export const cancelInvitation = async (invitationId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/${invitationId}/cancel`
    )
}

// ---- 그룹 초대(TimeToEat #399): 친구 2~5명에게 한 번에. 받은 사람은 1:1 과 같은 수락·거절 주소를 쓴다.

export const GROUP_INVITEE_MIN = 2
export const GROUP_INVITEE_MAX = 5

export type InvitationGroupStatus = 'OPEN' | 'CONFIRMED' | 'CLOSED'

export interface InvitationGroupMember {
    invitationId: number
    memberId: number
    name: string
    profileImageUrl?: string | null
    status: InvitationStatus
}

// GET /invitations/groups/{id}. 보낸 사람·받은 사람만, 아니면 404
export interface InvitationGroupResponse {
    groupId: number
    role: 'SENT' | 'RECEIVED'
    inviterId: number
    inviterName?: string | null
    inviterProfileImageUrl?: string | null
    message?: string | null
    status: InvitationGroupStatus
    // CLOSED 일 때: CANCELLED(보낸 사람 취소) | NO_ACCEPT(수락 없음) | DISSOLVED(대기실 해산)
    closeReason?: 'CANCELLED' | 'NO_ACCEPT' | 'DISSOLVED' | null
    createdAt: string
    expiresAt: string
    // 마감이 지났는데 아직 정리 전(1분 안에 확정·종료된다)
    // 정해진 그룹 밥약이 취소됐는지(TimeToEat #441). 옛 서버에는 없다.
    meetingCancelled?: boolean
    deadlinePassed: boolean
    confirmedAt?: string | null
    hasMeeting: boolean
    // 대기실 주소 뒷부분(예: g12)
    roomId: string
    // 받은 사람이면 내 초대 id
    myInvitationId?: number | null
    members: InvitationGroupMember[]
}

export const sendGroupInvitation = async (
    data: { inviteeIds: number[]; message: string },
    idempotencyKey: string
): Promise<BaseResponse<{ groupId: number }>> => {
    const response = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/send`,
        data,
        { headers: { 'Idempotency-Key': idempotencyKey } }
    )
    return response.data
}

export const getInvitationGroup = async (
    groupId: number
): Promise<BaseResponse<InvitationGroupResponse>> => {
    const response = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/${groupId}`
    )
    return response.data
}

// 지금 확정(보낸 사람). 수락한 친구가 없으면 409 INVITATION_GROUP_NO_ACCEPT
export const confirmInvitationGroup = async (
    groupId: number
): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/${groupId}/confirm`
    )
}

// 그룹 전체 취소(보낸 사람). 확정 뒤면 대기실 해산
export const cancelInvitationGroup = async (groupId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/${groupId}/cancel`
    )
}

// 그룹 대기실 나가기. 보낸 사람이 나가거나 수락한 친구가 모두 나가면 해산
export const leaveInvitationGroup = async (groupId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/groups/${groupId}/leave`
    )
}

// 대기실 방 id: 1:1 초대는 숫자, 그룹 초대는 g+숫자
export const GROUP_ROOM = /^g(\d+)$/
export const groupIdOfRoom = (roomId: string | number | undefined) => {
    const m = GROUP_ROOM.exec(String(roomId ?? ''))
    return m ? Number(m[1]) : null
}

// 대기실 입장 API 경로(VITE_BASE_API_URL 뒤). 입장 API 를 먼저 불러야 Socket 방이 열린다.
export const enterRoomPath = (
    kind: 'announcement' | 'invitation',
    roomId: string | number
) => {
    if (kind === 'announcement') return `meetings/rooms/${roomId}/enter`
    const group = groupIdOfRoom(roomId)
    return group !== null
        ? `invitations/groups/${group}/enter`
        : `invitations/${roomId}/enter`
}
