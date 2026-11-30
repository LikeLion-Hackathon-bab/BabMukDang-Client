import { client } from './client'
import { BaseResponse } from './dto'

// Spring CouponResponse (GET /api/v1/coupons/me?status=UNUSED|USED)
export interface CouponResponse {
    couponId: number
    title: string
    shopName: string
    type: 'DISCOUNT' | 'SERVICE'
    condition: string
    expiresAt: string // yyyy-MM-dd
    used: boolean
    thumbnailUrl: string
    // 사용 조건. 비어 있으면 조건 없음
    validFrom?: string | null // yyyy-MM-dd 부터
    usableFrom?: string | null // HH:mm:ss 부터(하루 중)
    usableUntil?: string | null // HH:mm:ss 전까지
    minOrderAmount?: number | null // 원
    merchantOnly?: boolean // 특정 가맹점 전용
}

// 사용 코드 상태. PENDING: 직원 승인 기다림(아직 사용 전) / APPROVED: 사용됨
// CANCELLED: 취소했거나 새 코드를 받음 / EXPIRED: 120초 지남
export type RedemptionStatus = 'PENDING' | 'APPROVED' | 'CANCELLED' | 'EXPIRED'

// Spring RedemptionResponse
export interface RedemptionResponse {
    redemptionId: number
    couponId: number
    status: RedemptionStatus
    code: string | null // PENDING 일 때만
    expiresAt: string
    remainingSeconds: number // 서버 시각 기준 남은 초
    approvedAt: string | null
}

export type CouponStatus = 'UNUSED' | 'USED'

export const getMyCoupons = async (
    status?: CouponStatus
): Promise<BaseResponse<CouponResponse[]>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/me`,
        { params: status ? { status } : undefined }
    )
    return res.data
}

// POST /api/v1/coupons/{couponId}/redemptions (201): 6자리 코드, 120초
export const startRedemption = async (
    couponId: number
): Promise<BaseResponse<RedemptionResponse>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/${couponId}/redemptions`
    )
    return res.data
}

// GET 가장 최근 코드 상태(받은 적 없으면 data=null)
export const getCurrentRedemption = async (
    couponId: number
): Promise<BaseResponse<RedemptionResponse | null>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/${couponId}/redemptions/current`
    )
    return res.data
}

// DELETE 진행 중 코드 취소(204)
export const cancelRedemption = async (couponId: number): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/${couponId}/redemptions/current`
    )
}

// 예전 본인 사용 처리. 지금 화면은 쓰지 않는다(사용 코드 + 가맹점 직원 승인).
// POST /api/v1/coupons/{couponId}/use (204)
export const redeemCoupon = async (couponId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/${couponId}/use`
    )
}
