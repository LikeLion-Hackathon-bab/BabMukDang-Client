import { client } from './client'
import {
    Onboarding,
    PreferenceMetaResponse,
    PreferenceSummaryResponse
} from './dto'

export interface OnboardingPreferenceRequest extends Onboarding {
    // 선택지에 없는 직접 입력 항목. Spring 9b5f192에는 없는 필드라 무시된다(spring.patch).
    customLikedLabels?: string[]
    customDislikedLabels?: string[]
    customAllergyLabels?: string[]
}
// Spring ProfileOnboardingRequest (userName 필수, 최대 50자)
export interface ProfileOnboardingRequest extends OnboardingPreferenceRequest {
    userName: string
    profileImageUrl?: string
    bio?: string
}

// Spring PreferenceCommandController: POST /api/v1/preferences/onboarding (204)
// 선호·비선호·알레르기를 통째로 교체한다. 프로필 수정의 음식 저장에도 쓴다.
export const postOnboardingPreference = async (
    data: OnboardingPreferenceRequest
): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/preferences/onboarding`,
        data
    )
}

// Spring OnboardingController: POST /api/v1/onboarding (204)
// 이름·사진·소개 + 선호·비선호·알레르기를 한 트랜잭션으로 저장한다.
export const postOnboarding = async (
    data: ProfileOnboardingRequest
): Promise<void> => {
    await client.post(`${import.meta.env.VITE_BASE_API_URL}/onboarding`, data)
}
export const getPreferenceSummary =
    async (): Promise<PreferenceSummaryResponse> => {
        const res = await client.get(
            `${import.meta.env.VITE_BASE_API_URL}/preferences/me`
        )
        return res.data
    }

export const getPreferenceMeta = async (): Promise<PreferenceMetaResponse> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/preferences/me/meta`
    )
    return res.data
}
