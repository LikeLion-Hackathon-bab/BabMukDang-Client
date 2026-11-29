import { client } from './client'
import type {
    BaseResponse,
    FriendMealFilter,
    FriendMealListResponse
} from './dto'

/**
 * 친구들의 식사 상태를 조회합니다.
 * @param filter - 필터 옵션 (기본값: 'ALL')
 * @returns 친구들의 식사 상태 목록
 */
export const getFriendMeals = async (
    filter: FriendMealFilter['filter'] = 'ALL'
): Promise<FriendMealListResponse> => {
    const response = await client.get<FriendMealListResponse>(
        `${import.meta.env.VITE_BASE_API_URL}/friends/me/meals`,
        {
            params: { filter }
        }
    )
    return response.data
}

/**
 * 친구를 끊습니다(DELETE /friends/{memberId}, 성공 204). 상대에게 알림은 가지 않습니다.
 * 이미 끊은 상대는 다시 보내도 204입니다.
 */
export const removeFriend = async (memberId: number): Promise<void> => {
    await client.delete(
        `${import.meta.env.VITE_BASE_API_URL}/friends/${memberId}`
    )
}

// ── 회원 검색·친구 요청(Spring #352, qa-cloud/p1-features/friend-request/API.md) ──
// 응답은 모두 BaseResponse, 오류는 {code, message} + HTTP 상태. 화면 문구는 lib/friendRequestCopy 가 code 로 고른다.
const BASE = import.meta.env.VITE_BASE_API_URL

/** 나와 상대의 관계. SENT: 내가 보낸 대기 요청, RECEIVED: 상대가 보낸 대기 요청 */
export type FriendRelation = 'NONE' | 'FRIEND' | 'SENT' | 'RECEIVED'
export type FriendRequestBox = 'received' | 'sent'

/** 검색 결과·추천 한 사람. requestId 는 SENT/RECEIVED 일 때만 있다 */
export interface MemberWithRelation {
    memberId: number
    nickname: string
    profileImageUrl: string | null
    relation: FriendRelation
    requestId: number | null
    mutualFriendCount: number
}

export interface FriendRelationResponse {
    memberId: number
    relation: FriendRelation
    requestId: number | null
}

export interface FriendRequestItem {
    requestId: number
    memberId: number
    nickname: string
    profileImageUrl: string | null
    createdAt: string
    mutualFriendCount: number
}

export interface SendFriendRequestResponse {
    requestId: number
    status: 'PENDING'
    /** false: 같은 방향 대기 요청이 이미 있었다(연속 클릭) */
    created: boolean
}

export interface AcceptFriendRequestResponse {
    memberId: number
    relation: 'FRIEND'
}

/** 검색어 길이(앞뒤 공백 제거 후). 밖이면 서버가 400 MEMBER_SEARCH_QUERY_INVALID */
export const MEMBER_SEARCH_MIN = 2
export const MEMBER_SEARCH_MAX = 20

/** 닉네임 검색(최대 20명). signal 을 넘기면 검색어가 바뀔 때 앞 요청을 끊는다 */
export const searchMembers = async (
    q: string,
    signal?: AbortSignal
): Promise<BaseResponse<MemberWithRelation[]>> => {
    const res = await client.get(`${BASE}/members/search`, {
        params: { q },
        signal
    })
    return res.data
}

export const getFriendRelation = async (
    memberId: number
): Promise<BaseResponse<FriendRelationResponse>> => {
    const res = await client.get(`${BASE}/friends/relation/${memberId}`)
    return res.data
}

/** 201 새 요청, 200 이미 보낸 요청(created:false) */
export const sendFriendRequest = async (
    receiverId: number
): Promise<BaseResponse<SendFriendRequestResponse>> => {
    const res = await client.post(`${BASE}/friends/requests`, { receiverId })
    return res.data
}

/** 대기 요청만, 최근 순 */
export const getFriendRequests = async (
    box: FriendRequestBox = 'received'
): Promise<BaseResponse<FriendRequestItem[]>> => {
    const res = await client.get(`${BASE}/friends/requests`, {
        params: { box }
    })
    return res.data
}

export const getFriendRequestCount = async (): Promise<
    BaseResponse<{ received: number }>
> => {
    const res = await client.get(`${BASE}/friends/requests/count`)
    return res.data
}

export const acceptFriendRequest = async (
    requestId: number
): Promise<BaseResponse<AcceptFriendRequestResponse>> => {
    const res = await client.post(
        `${BASE}/friends/requests/${requestId}/accept`
    )
    return res.data
}

/** 204. 이미 거절한 요청은 다시 보내도 204 */
export const declineFriendRequest = async (
    requestId: number
): Promise<void> => {
    await client.post(`${BASE}/friends/requests/${requestId}/decline`)
}

/** 보낸 요청 취소, 204. 이미 취소한 요청은 다시 보내도 204 */
export const cancelFriendRequest = async (requestId: number): Promise<void> => {
    await client.delete(`${BASE}/friends/requests/${requestId}`)
}

/** 함께 아는 친구가 1명 이상인 비친구, 많은 순 최대 10명 */
export const getFriendSuggestions = async (): Promise<
    BaseResponse<MemberWithRelation[]>
> => {
    const res = await client.get(`${BASE}/friends/suggestions`)
    return res.data
}
