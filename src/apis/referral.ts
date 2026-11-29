import { client } from './client'
import { BaseResponse } from './dto'

// Spring ReferralCreateResponse (POST /api/v1/referrals)
export interface ReferralCreateResponse {
    code: string
    link: string // app.referral.base-url + "?code=" + code
    expiresAt: string
}

// Spring ReferralItemResponse (GET /api/v1/referrals/me, 최근 생성 순)
export interface ReferralItemResponse {
    code: string
    createdAt: string
    expiresAt: string
    used: boolean
    usedByMemberId: number | null
    usedByUserName: string | null
}

export const createReferral = async (): Promise<
    BaseResponse<ReferralCreateResponse>
> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/referrals`
    )
    return res.data
}

export const getMyReferrals = async (): Promise<
    BaseResponse<ReferralItemResponse[]>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/referrals/me`
    )
    return res.data
}

// POST /api/v1/referrals/redeem?code= (204 / 404 없음 / 400 만료·자기 코드 / 409 이미 사용)
export const redeemReferral = async (code: string): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/referrals/redeem`,
        null,
        { params: { code } }
    )
}

// /invite?code= 로 들어온 코드를 가입·로그인 뒤 등록할 때까지 보관한다.
const PENDING_KEY = 'pendingReferralCode'
export const savePendingReferralCode = (code: string) => {
    try {
        localStorage.setItem(PENDING_KEY, code)
    } catch {
        /* 저장소를 못 쓰면 수동 입력으로 등록한다 */
    }
}
export const readPendingReferralCode = (): string | null => {
    try {
        return localStorage.getItem(PENDING_KEY)
    } catch {
        return null
    }
}
export const clearPendingReferralCode = () => {
    try {
        localStorage.removeItem(PENDING_KEY)
    } catch {
        /* 무시 */
    }
}

export const inviteLinkOf = (code: string) =>
    new URL(`/invite?code=${encodeURIComponent(code)}`, window.location.origin)
        .href

// Spring 오류 응답을 화면 문구로 바꾼다(CE-03). 서버 문구(합니다체, "추천 코드")는 그대로 보여 주지 않고 code로 나눈다.
// 409 는 두 가지다: 코드가 이미 쓰임(CODE_ALREADY_USED), 내가 이미 코드를 등록함(ALREADY_REDEEMED).
const REFERRAL_ERROR_TEXT: Record<string, string> = {
    REFERRAL_CODE_NOT_FOUND: '유효하지 않은 초대 코드예요.',
    REFERRAL_CODE_EXPIRED:
        '기간이 지난 초대 코드예요. 친구에게 새 코드를 받아 주세요.',
    REFERRAL_CODE_ALREADY_USED: '이미 사용된 초대 코드예요.',
    REFERRAL_ALREADY_REDEEMED: '초대 코드는 한 번만 등록할 수 있어요.',
    SELF_REFERRAL_NOT_ALLOWED: '내 초대 코드는 등록할 수 없어요.'
}

export const referralErrorMessage = (status?: number, code?: string) => {
    if (code && REFERRAL_ERROR_TEXT[code]) return REFERRAL_ERROR_TEXT[code]
    if (status === 404) return REFERRAL_ERROR_TEXT.REFERRAL_CODE_NOT_FOUND
    if (status === 409) return REFERRAL_ERROR_TEXT.REFERRAL_CODE_ALREADY_USED
    if (status === 400) return '초대 코드를 다시 확인해 주세요.'
    return '초대 코드를 등록하지 못했어요. 다시 시도해 주세요.'
}
