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
    // Spring 목록 응답에 message가 추가되어야 채워진다(qa-cloud/client-actions/spring.patch).
    message?: string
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

// F46: 수락된 초대 취소·대기실 나가기 (contracts/participation-cancel.md §2). 204(재전송도 204), 404, 409
export const cancelInvitation = async (invitationId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/invitations/${invitationId}/cancel`
    )
}
