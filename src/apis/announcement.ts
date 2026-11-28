import { client } from './client'
import { BaseResponse, PostRequest, PostResponse } from './dto'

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

// Spring에 DELETE /api/v1/posts/{postId}가 있어야 동작한다(qa-cloud/client-actions/spring.patch).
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
