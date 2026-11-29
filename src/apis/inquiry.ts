import { client } from './client'
import { BaseResponse } from './dto'

export const INQUIRY_CATEGORIES = [
    { code: 'ACCOUNT', label: '계정·로그인' },
    { code: 'BUG', label: '오류 신고' },
    { code: 'MEETING', label: '밥약·매칭' },
    { code: 'COUPON', label: '쿠폰·챌린지' },
    { code: 'PRIVACY', label: '개인정보' },
    { code: 'ETC', label: '기타' }
] as const
export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number]['code']
export type InquiryStatus = 'RECEIVED' | 'ANSWERED'

export const INQUIRY_STATUS_LABEL: Record<InquiryStatus, string> = {
    RECEIVED: '접수됨',
    ANSWERED: '답변 완료'
}

export function inquiryCategoryLabel(code: string): string {
    return INQUIRY_CATEGORIES.find(c => c.code === code)?.label ?? '기타'
}

export interface InquiryRequest {
    category: InquiryCategory
    title: string
    content: string
    replyEmail?: string
    appVersion?: string
}
export interface InquiryCreated {
    id: number
    status: InquiryStatus
    createdAt: string
}
export interface InquirySummary {
    id: number
    category: InquiryCategory
    title: string
    status: InquiryStatus
    createdAt: string
    answeredAt: string | null
}
export interface InquiryDetail extends InquirySummary {
    content: string
    replyEmail: string | null
    appVersion: string | null
    answer: string | null
}
export interface InquiryPage {
    content: InquirySummary[]
    number: number
    last: boolean
    totalElements: number
}

const base = () => `${import.meta.env.VITE_BASE_API_URL}/inquiries`

/** 같은 Idempotency-Key 로 다시 보내면 서버가 처음 만든 문의를 돌려준다(두 번 눌러도 1건) */
export const createInquiry = async (
    body: InquiryRequest,
    idempotencyKey: string
): Promise<BaseResponse<InquiryCreated>> => {
    const res = await client.post(base(), body, {
        headers: { 'Idempotency-Key': idempotencyKey }
    })
    return res.data
}

export const getMyInquiries = async (
    page = 0,
    size = 20
): Promise<BaseResponse<InquiryPage>> => {
    const res = await client.get(`${base()}/me`, { params: { page, size } })
    return res.data
}

export const getInquiry = async (
    id: number
): Promise<BaseResponse<InquiryDetail>> => {
    const res = await client.get(`${base()}/${id}`)
    return res.data
}
