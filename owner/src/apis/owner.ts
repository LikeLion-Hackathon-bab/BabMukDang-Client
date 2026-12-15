import { client } from '@/apis/client'

// 사장님 웹 API(Spring /api/v1/owner). 응답은 { code, message, data }.
// 시각은 모두 한국 시각 문자열(시간대 없음, 예: 2026-12-13T11:00:00).

export interface OwnerEnvelope<T> {
    code: string
    message: string
    data: T
}

export type OwnerState =
    | 'NONE'
    | 'PENDING'
    | 'REJECTED'
    | 'APPROVED'
    | 'SUSPENDED'

export interface OwnerMerchant {
    id: number
    name: string
    address: string
    phone: string
    kakaoPlaceId: string | null
    kakaoPlaceUrl: string | null
    status: string
    approvedAt: string | null
}

export interface OwnerApplication {
    id: number
    status: string
    businessNumberLast4: string
    businessStatus: 'UNCHECKED' | 'ACTIVE' | 'CLOSED'
    decisionReason: string | null
    createdAt: string
    decidedAt: string | null
}

export interface OwnerMe {
    state: OwnerState
    merchant: OwnerMerchant | null
    application: OwnerApplication | null
}

export interface ApplicationRequest {
    merchantName: string
    address: string
    phone: string
    kakaoPlaceUrl: string | null
    businessNumber: string
    /** Socket presign-owner-doc 가 준 비공개 키(owner-docs/...). 공개 주소가 아니다 */
    certificateImageKey: string
    termsAgreed: boolean
}

export interface MerchantUpdateRequest {
    name: string
    address: string
    phone: string
    kakaoPlaceUrl: string | null
}

export type NewsKind = 'COMMERCIAL_NEWS' | 'DISCOUNT_NEWS' | 'MEAL_NEWS'

export interface NewsView {
    id: number
    kind: NewsKind
    title: string
    body: string
    imageUrl: string | null
    startAt: string
    endAt: string
    status: 'POSTED' | 'HIDDEN'
    hiddenReason: string | null
    version: number
    live: boolean
    createdAt: string
    updatedAt: string
}

export interface NewsRequest {
    kind: NewsKind
    title: string
    body: string
    imageUrl: string | null
    startAt: string | null
    endAt: string
    version?: number
}

export interface Page<T> {
    content: T[]
    totalElements: number
    totalPages: number
    number: number
    size: number
}

const base = () => `${import.meta.env.VITE_BASE_API_URL}/owner`

export const getOwnerMe = async () =>
    (await client.get<OwnerEnvelope<OwnerMe>>(`${base()}/me`)).data.data

export const applyOwner = async (body: ApplicationRequest) =>
    (await client.post<OwnerEnvelope<OwnerMe>>(`${base()}/applications`, body))
        .data.data

export const updateMerchant = async (body: MerchantUpdateRequest) =>
    (
        await client.patch<OwnerEnvelope<OwnerMerchant>>(
            `${base()}/merchant`,
            body
        )
    ).data.data

// 가게당 게시 중 소식은 10개까지라 한 번에 50개(최대)를 받으면 거의 다 보인다
export const getMyNews = async (page = 0, size = 50) =>
    (
        await client.get<OwnerEnvelope<Page<NewsView>>>(`${base()}/news`, {
            params: { page, size }
        })
    ).data.data

export const getNews = async (id: number) =>
    (await client.get<OwnerEnvelope<NewsView>>(`${base()}/news/${id}`)).data
        .data

export const createNews = async (body: NewsRequest) =>
    (await client.post<OwnerEnvelope<NewsView>>(`${base()}/news`, body)).data
        .data

export const updateNews = async (id: number, body: NewsRequest) =>
    (await client.patch<OwnerEnvelope<NewsView>>(`${base()}/news/${id}`, body))
        .data.data

export const deleteNews = async (id: number, version: number) => {
    await client.delete(`${base()}/news/${id}`, { params: { version } })
}
