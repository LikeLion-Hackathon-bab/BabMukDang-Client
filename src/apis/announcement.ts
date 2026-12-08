import { client } from './client'
import {
    BaseResponse,
    JoinRequest,
    JoinResult,
    PostRequest,
    PostResponse,
    PostUpdateRequest
} from './dto'

export const getAnnouncements = async (): Promise<
    BaseResponse<PostResponse[]>
> => {
    // includeFull: 인원이 다 찬 공고도 모집 중 공고 뒤에 받는다(빈자리 알림을 켤 수 있게). 옛 서버는 무시한다
    const res = await client.get(`${import.meta.env.VITE_BASE_API_URL}/posts`, {
        params: { includeFull: true }
    })
    return res.data
}

export const postAnnouncement = async (
    data: PostRequest
): Promise<BaseResponse<void>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/posts`,
        data
    )
    return res.data
}

export const closeAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<void>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}/close`
    )
    return res.data
}

// 승인제 공고는 data.status 가 PENDING(신청만 됨). 옛 서버는 data 가 없다(= 참여)
export const joinAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<JoinResult | undefined>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/participate/${announcementId}`
    )
    return res.data
}

export const subscribeAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<void>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/subscribe/${announcementId}`
    )
    return res.data
}

// E2E-12 빈자리 알림 끄기. 구독이 없어도 204
export const unsubscribeAnnouncement = async (
    announcementId: number
): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/subscribe/${announcementId}`
    )
}

// E2E-12 승인제: 대기 중 신청 목록(작성자만)
export const getJoinRequests = async (
    announcementId: number
): Promise<BaseResponse<JoinRequest[]>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}/requests`
    )
    return res.data
}

export type JoinRequestDecision = 'approve' | 'reject'

// E2E-12 승인제: 신청 승인·거절(작성자만). 응답은 갱신된 공고
export const decideJoinRequest = async ({
    announcementId,
    requestId,
    decision
}: {
    announcementId: number
    requestId: number
    decision: JoinRequestDecision
}): Promise<BaseResponse<PostResponse>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}/requests/${requestId}/${decision}`
    )
    return res.data
}

// Spring에 DELETE /api/v1/posts/{postId}가 있어야 동작한다.
export const deleteAnnouncement = async (
    announcementId: number
): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}`
    )
}

// F46: 공고 참여 취소·대기실 나가기 (contracts/participation-cancel.md §1). 204, 404=이미 나감, 409=작성자·확정됨
// E2E-12: 승인제 공고에서 대기 중 신청만 있으면 신청을 거둔다(204)
export const cancelParticipation = async (postId: number): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/participate/${postId}`
    )
}

// E2E-11 공고 하나(상태 무관). 대기실에서 내가 작성자인지 볼 때 쓴다
export const getAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<PostResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}`
    )
    return res.data
}

// E2E-11 공고 수정. 시간·장소를 바꾸면 서버가 참여자의 참여를 풀고 알린다. 버전이 다르면 409
export const updateAnnouncement = async ({
    announcementId,
    data
}: {
    announcementId: number
    data: PostUpdateRequest
}): Promise<BaseResponse<PostResponse>> => {
    const res = await client.patch(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}`,
        data
    )
    return res.data
}

// E2E-11 공고 취소(확정 전까지). 참여자에게 알리고 대기실이 있으면 닫는다. 다시 보내도 200
export const cancelAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<PostResponse>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}/cancel`
    )
    return res.data
}
