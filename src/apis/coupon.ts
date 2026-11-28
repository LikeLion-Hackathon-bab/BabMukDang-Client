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

// POST /api/v1/coupons/{couponId}/use (204)
export const redeemCoupon = async (couponId: number): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/coupons/${couponId}/use`
    )
}
