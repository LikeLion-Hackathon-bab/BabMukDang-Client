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
