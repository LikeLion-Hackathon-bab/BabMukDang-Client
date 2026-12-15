import { client } from './client'
import type { BaseResponse } from './dto'
import type { SpringPage } from './admin'

// 사장님 가게 신청·소식 운영 API(ROLE_ADMIN, C-OW2). 관리자가 아니면 403
const BASE = import.meta.env.VITE_BASE_API_URL

export type OwnerApplicationStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type MerchantStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'
export type BusinessStatus = 'UNCHECKED' | 'ACTIVE' | 'CLOSED'
export type OwnerNewsStatus = 'POSTED' | 'HIDDEN' | 'DELETED'
export type OwnerNewsKind = 'COMMERCIAL_NEWS' | 'DISCOUNT_NEWS' | 'MEAL_NEWS'

export interface AdminMerchant {
    id: number
    name: string
    address: string | null
    phone: string | null
    kakaoPlaceId: string | null
    kakaoPlaceUrl: string | null
    status: MerchantStatus
    approvedAt?: string | null
}

export interface AdminOwnerApplication {
    id: number
    memberId: number
    memberName: string | null
    merchant: AdminMerchant
    businessNumberLast4: string
    businessStatus: BusinessStatus
    sameBusinessCount: number
    /** 등록증이 아직 있는지. 주소는 목록에 없고 열 때 따로 받는다(C-QA10) */
    hasCertificate: boolean
    certificatePurged: boolean
    termsVersion: string | null
    status: OwnerApplicationStatus
    decisionReason: string | null
    createdAt: string
    decidedAt: string | null
    decidedBy: number | null
}

export interface AdminOwnerNews {
    id: number
    merchantId: number
    merchantName: string
    merchantStatus: MerchantStatus
    authorId: number
    kind: OwnerNewsKind
    title: string
    body: string
    imageUrl: string | null
    startAt: string
    endAt: string
    status: OwnerNewsStatus
    hiddenReason: string | null
    createdAt: string
}

export const getOwnerApplications = async (
    status: OwnerApplicationStatus,
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AdminOwnerApplication>>> => {
    const res = await client.get(`${BASE}/admin/owner-applications`, {
        params: { status, page, size }
    })
    return res.data
}

/** 등록증을 잠깐(expiresIn 초) 볼 수 있는 서명 주소. 열 때마다 서버 조치 기록에 남는다 */
export const getOwnerCertificate = async (
    id: number
): Promise<{ url: string; expiresIn: number }> => {
    const res = await client.get<
        BaseResponse<{ url: string; expiresIn: number }>
    >(`${BASE}/admin/owner-applications/${id}/certificate`)
    if (!res.data.data) throw new Error('empty certificate url')
    return res.data.data
}

export const decideOwnerApplication = async (
    id: number,
    body: { approve: boolean; reason?: string }
): Promise<BaseResponse<AdminOwnerApplication>> => {
    const res = await client.post(
        `${BASE}/admin/owner-applications/${id}/decision`,
        body
    )
    return res.data
}

export const getOwnerNews = async (
    status: OwnerNewsStatus,
    page = 0,
    size = 20
): Promise<BaseResponse<SpringPage<AdminOwnerNews>>> => {
    const res = await client.get(`${BASE}/admin/owner-news`, {
        params: { status, page, size }
    })
    return res.data
}

export const hideOwnerNews = async (
    id: number,
    reason: string
): Promise<BaseResponse<AdminOwnerNews>> => {
    const res = await client.post(`${BASE}/admin/owner-news/${id}/hide`, {
        reason
    })
    return res.data
}

export const setMerchantSuspended = async (
    merchantId: number,
    suspend: boolean,
    reason: string
): Promise<BaseResponse<AdminMerchant>> => {
    const res = await client.post(
        `${BASE}/admin/merchants/${merchantId}/${suspend ? 'suspend' : 'activate'}`,
        { reason }
    )
    return res.data
}
