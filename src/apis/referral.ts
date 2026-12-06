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
    // 보상 상태. 안 쓴 코드는 null
    rewardStatus?: ReferralRewardStatus | null
}

// PENDING: 가입함, 첫 밥 인증 기다림 / QUALIFIED: 첫 인증함, 보상 준비 중(재고)
// REWARDED: 쿠폰 받음 / EXPIRED: 기한 안에 첫 인증이 없었음
export type ReferralRewardStatus =
    | 'PENDING'
    | 'QUALIFIED'
    | 'REWARDED'
    | 'EXPIRED'
    | 'INELIGIBLE'

// Spring ReferralStatusResponse (GET /api/v1/referrals/me/status)
export interface ReferralStatusResponse {
    // 내가 다른 사람 코드로 가입한 관계(없으면 null)
    invited: {
        inviterName: string
        status: ReferralRewardStatus
        registeredAt: string
        qualifyDeadline: string | null
        rewardedAt: string | null
    } | null
    // 내 코드로 가입한 사람들(최근 등록 순)
    invitees: {
        memberId: number
        userName: string
        status: ReferralRewardStatus
        registeredAt: string
        qualifyDeadline: string | null
        rewardedAt: string | null
        inviterRewarded: boolean
    }[]
    inviterRewardedCount: number
    inviterRewardLimit: number
    qualifyDays: number
}

export const getReferralStatus = async (): Promise<
    BaseResponse<ReferralStatusResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/referrals/me/status`
    )
    return res.data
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

// Spring ReferralPreviewResponse (GET /api/v1/referrals/preview?code=, 로그인 없이). 없는 코드는 404
export interface ReferralPreviewResponse {
    inviterName: string
    status: 'VALID' | 'USED' | 'EXPIRED'
}

export const getReferralPreview = async (
    code: string
): Promise<BaseResponse<ReferralPreviewResponse>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/referrals/preview`,
        { params: { code } }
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
