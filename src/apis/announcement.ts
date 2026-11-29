import { client } from './client'
import {
    BaseResponse,
    PostRequest,
    PostResponse,
    PostUpdateRequest
} from './dto'

export const getAnnouncements = async (): Promise<
    BaseResponse<PostResponse[]>
> => {
    const res = await client.get(`${import.meta.env.VITE_BASE_API_URL}/posts`)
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

export const joinAnnouncement = async (
    announcementId: number
): Promise<BaseResponse<void>> => {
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

// Spring에 DELETE /api/v1/posts/{postId}가 있어야 동작한다.
export const deleteAnnouncement = async (
    announcementId: number
): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/posts/${announcementId}`
    )
}

// F46: 공고 참여 취소·대기실 나가기 (contracts/participation-cancel.md §1). 204, 404=이미 나감, 409=작성자·확정됨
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
