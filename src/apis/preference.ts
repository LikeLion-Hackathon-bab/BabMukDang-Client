import { client } from './client'
import {
    Onboarding,
    PreferenceMetaResponse,
    PreferenceSummaryResponse
} from './dto'

export interface OnboardingPreferenceRequest extends Onboarding {
    // 선택지에 없는 직접 입력 항목. 새 Spring(qa/spring-followups 106fe26)은 customAllergyLabels(최대 50)를 저장하고 프로필 상세로 돌려준다. 나머지 둘은 아직 무시된다.
    customLikedLabels?: string[]
    customDislikedLabels?: string[]
    customAllergyLabels?: string[]
    // 직접 입력한 좋아하는/못 먹는 음식(TimeToEat#398). 보내지 않으면 서버는 저장된 값을 그대로 둔다.
    // 위의 customLikedLabels 는 예전부터 보내던 이름이라 서버가 무시한다(옛 앱이 빈 목록으로 지우지 않게 이름을 나눔).
    customLikedFoods?: string[]
    customDislikedFoods?: string[]
}
// Spring ProfileOnboardingRequest (userName 필수, 최대 50자)
export interface ProfileOnboardingRequest extends OnboardingPreferenceRequest {
    userName: string
    profileImageUrl?: string
    bio?: string
}

// Spring PreferenceCommandController: POST /api/v1/preferences/onboarding (204)
// 선호·비선호·알레르기를 통째로 교체한다. 프로필 수정의 음식 저장에도 쓴다.
// expectedRevision: 화면이 읽은 취향 버전(프로필 상세 preferenceRevision). 서버 값과 다르면 409
// PREFERENCE_REVISION_CONFLICT(다른 기기가 먼저 저장함). 비우면 확인하지 않는다(가입 화면).
export const postOnboardingPreference = async (
    data: OnboardingPreferenceRequest & { expectedRevision?: number }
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
