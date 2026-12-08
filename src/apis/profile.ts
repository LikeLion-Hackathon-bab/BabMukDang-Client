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
    // 본인 조회에만 온다(TimeToEat#349). 수정 저장 때 그대로 돌려보내 다른 기기 저장과 겹치는지 서버가 본다.
    // version: 이름·소개·사진 버전, preferenceRevision: 음식 취향 버전. 옛 서버에는 없다.
    version?: number
    preferenceRevision?: number
    // 직접 입력한 좋아하는/못 먹는 음식(C-PE1). 옛 서버에는 없고, 없으면 저장도 안 된다.
    customLikedFoods?: string[]
    customDislikedFoods?: string[]
}

// 선택지 라벨 + 직접 입력(같은 라벨은 한 번)
const withCustom = (items: PreferenceItem[] | undefined, custom?: string[]) =>
    Array.from(
        new Set([...(items ?? []).map(item => item.label), ...(custom ?? [])])
    )

export const likeLabels = (
    profile: Pick<ProfileDetailResponse, 'likes' | 'customLikedFoods'>
): string[] => withCustom(profile.likes, profile.customLikedFoods)

export const dislikeLabels = (
    profile: Pick<ProfileDetailResponse, 'dislikes' | 'customDislikedFoods'>
): string[] => withCustom(profile.dislikes, profile.customDislikedFoods)

// 서버가 직접 입력 음식을 저장하는지. 옛 서버는 이 필드를 주지 않는다.
export const supportsCustomFoods = (
    profile: Pick<ProfileDetailResponse, 'customLikedFoods'>
) => Array.isArray(profile.customLikedFoods)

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
    // 화면이 읽은 버전. 서버 값과 다르면 409 PROFILE_VERSION_CONFLICT. 비우면 확인하지 않는다.
    version?: number
    preferenceRevision?: number
}

// 다른 기기에서 먼저 저장해 서버가 이번 저장을 거절한 경우(409)
const STALE_CODES = ['PROFILE_VERSION_CONFLICT', 'PREFERENCE_REVISION_CONFLICT']
export const isStaleProfileError = (e: unknown): boolean => {
    const err = e as {
        isAxiosError?: boolean
        response?: { status?: number; data?: { code?: string } }
    } | null
    if (!err?.isAxiosError || err.response?.status !== 409) return false
    return STALE_CODES.includes(err.response?.data?.code ?? '')
}

export const STALE_PROFILE_MESSAGE =
    '다른 기기에서 내 정보가 먼저 바뀌었어요. 최신 내용을 불러왔으니 확인하고 다시 저장해 주세요.'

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
