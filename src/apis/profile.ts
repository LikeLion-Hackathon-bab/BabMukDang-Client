import { client } from './client'
import { BaseResponse } from './dto'

export interface ProfileResponse {
    memberId: number
    userName: string
    profileImageUrl: string
    bio: string
    meetingCount: number
}

export interface ProfileDetailResponse {
    memberId: number
    userName: string
    profileImageUrl: string
    bio: string
    meetingCount: number
    likes: PreferenceItem[]
    dislikes: PreferenceItem[]
    allergies: PreferenceItem[]
    // 선택지에 없는 직접 입력 알레르기(F07, TimeToEat qa/spring-followups 106fe26). 옛 서버에는 없다.
    customAllergyLabels?: string[]
    // 직접 입력한 좋아하는/못 먹는 음식(C-PE1). 옛 서버에는 없고, 없으면 저장도 안 된다.
    customLikedLabels?: string[]
    customDislikedLabels?: string[]
}

// 선택지 라벨 + 직접 입력(같은 라벨은 한 번)
const withCustom = (items: PreferenceItem[] | undefined, custom?: string[]) =>
    Array.from(
        new Set([...(items ?? []).map(item => item.label), ...(custom ?? [])])
    )

export const likeLabels = (
    profile: Pick<ProfileDetailResponse, 'likes' | 'customLikedLabels'>
): string[] => withCustom(profile.likes, profile.customLikedLabels)

export const dislikeLabels = (
    profile: Pick<ProfileDetailResponse, 'dislikes' | 'customDislikedLabels'>
): string[] => withCustom(profile.dislikes, profile.customDislikedLabels)

// 서버가 직접 입력 음식을 저장하는지. 옛 서버는 이 필드를 주지 않는다.
export const supportsCustomFoods = (
    profile: Pick<ProfileDetailResponse, 'customLikedLabels'>
) => Array.isArray(profile.customLikedLabels)

// 화면에 보일 알레르기 라벨: 선택지 + 직접 입력(같은 라벨은 한 번)
export const allergyLabels = (
    profile: Pick<ProfileDetailResponse, 'allergies' | 'customAllergyLabels'>
): string[] =>
    Array.from(
        new Set([
            ...(profile.allergies ?? []).map(item => item.label),
            ...(profile.customAllergyLabels ?? [])
        ])
    )

export interface PreferenceItem {
    code: string
    label: string
}

export interface UpdateProfileRequest {
    userName: string
    profileImageUrl: string
    bio: string
}

export const getProfile = async (): Promise<BaseResponse<ProfileResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/profile`
    )
    return res.data
}

export const getMyProfileDetail = async (): Promise<
    BaseResponse<ProfileDetailResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/profile/detail`
    )
    return res.data
}
export const getMyProfile = async (): Promise<
    BaseResponse<ProfileResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/profile`
    )
    return res.data
}

export const getMemberProfile = async (
    memberId: number
): Promise<BaseResponse<ProfileResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/${memberId}/profile`
    )
    return res.data
}

export const getMemberProfileDetail = async (
    memberId: number
): Promise<BaseResponse<ProfileDetailResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/${memberId}/profile/detail`
    )
    return res.data
}

export const updateMyProfile = async (
    data: UpdateProfileRequest
): Promise<BaseResponse<ProfileResponse>> => {
    const res = await client.patch(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/profile`,
        data
    )
    return res.data
}
