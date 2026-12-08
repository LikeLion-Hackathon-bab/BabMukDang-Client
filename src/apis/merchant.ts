import { client } from './client'
import { BaseResponse } from './dto'

// 가맹점 직원 화면(Spring /api/v1/merchant). 직원이 아니면 403 NOT_MERCHANT_STAFF.
export interface MerchantMe {
    merchantId: number
    merchantName: string
}

export interface VerifyResult {
    redemptionId: number
    code: string
    couponTitle: string
    shopName: string
    condition: string
    couponExpiresAt: string
    codeExpiresAt: string
    remainingSeconds: number
    memberName: string // 가린 이름(김*수)
    validFrom: string | null
    usableFrom: string | null
    usableUntil: string | null
    minOrderAmount: number | null
    usable: boolean
    unusableMessage: string | null
}

export interface ApproveResult {
    redemptionId: number
    couponTitle: string
    memberName: string
    approvedAt: string
}

export interface MerchantHistory {
    merchantName: string
    date: string
    count: number
    items: {
        redemptionId: number
        couponTitle: string
        memberName: string
        approvedByName: string
        approvedAt: string
    }[]
}

const base = () => `${import.meta.env.VITE_BASE_API_URL}/merchant`

export const getMerchantMe = async (): Promise<BaseResponse<MerchantMe>> =>
    (await client.get(`${base()}/me`)).data

export const verifyRedemptionCode = async (
    code: string
): Promise<BaseResponse<VerifyResult>> =>
    (await client.post(`${base()}/redemptions/verify`, { code })).data

export const approveRedemption = async (
    redemptionId: number,
    code: string,
    minOrderConfirmed: boolean
): Promise<BaseResponse<ApproveResult>> =>
    (
        await client.post(`${base()}/redemptions/${redemptionId}/approve`, {
            code,
            minOrderConfirmed
        })
    ).data

export const getMerchantHistory = async (): Promise<
    BaseResponse<MerchantHistory>
> => (await client.get(`${base()}/redemptions`)).data
