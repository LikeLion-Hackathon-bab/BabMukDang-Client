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

export { referralErrorMessage } from '@/lib/referralError'
