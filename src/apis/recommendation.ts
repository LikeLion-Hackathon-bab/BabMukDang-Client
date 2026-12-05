import { isAxiosError } from 'axios'

import { client } from './client'
import type { BaseResponse } from './dto'

// 최근 먹은 메뉴 처리: EXCLUDE 는 빼고, PENALIZE 는 뒤로 보낸다(#356).
export type RecentMode = 'EXCLUDE' | 'PENALIZE'
export type RecommendationRating = 'GOOD' | 'BAD'
export type RecommendationFeedbackType = 'NOT_INTERESTED' | RecommendationRating

export interface MenuRecommendationItem {
    code: string | null
    label: string
    score: number | null
    // 서버가 확인한 사실만 담는다. 근거가 없으면 빈 목록
    reasons: string[]
    // PENALIZE 에서 최근 먹은 메뉴면 true. 옛 서버에는 없다.
    recent?: boolean
}

export interface MenuRecommendation {
    // 옛 서버(#356 전)에는 없다. 없으면 고르기·피드백을 숨긴다.
    recommendationId?: number
    recentMode?: RecentMode
    cached?: boolean
    createdAt?: string
    items: MenuRecommendationItem[]
    excludedCodes: string[]
    // 등록한 취향·알레르기나 최근 3일 식사 기록을 반영했는가. 옛 서버는 주지 않는다
    personalized?: boolean
    // 그중 등록한 취향·알레르기를 반영했는가
    tasteApplied?: boolean
    // 등록한 알레르기로 메뉴를 걸렀는가. 재료는 메뉴 이름으로 추정한 값이다
    allergyFiltered?: boolean
    // 추천 서버가 실패해 Spring 이 기본 메뉴 후보로 같은 거르기·순서를 적용했는가. 옛 서버는 주지 않는다
    degraded?: boolean
    // 다시 추천해도 지금 조건으로는 앞과 다른 메뉴가 없는가. 옛 서버는 주지 않는다
    exhausted?: boolean
}

export interface MenuRecommendationDetail extends MenuRecommendation {
    recommendationId: number
    selected: { code: string; label: string; selectedAt: string } | null
    feedback: {
        notInterested: string[]
        rating: RecommendationRating | null
    }
}

export interface MenuRecommendationHistoryItem {
    recommendationId: number
    createdAt: string
    recentMode: RecentMode
    topLabel: string | null
    itemCount: number
    selected: { code: string; label: string } | null
    rating: RecommendationRating | null
}

export interface MenuRecommendationHistoryPage {
    content: MenuRecommendationHistoryItem[]
    number: number
    last: boolean
    totalElements: number
}

const BASE = () => `${import.meta.env.VITE_BASE_API_URL}/recommendations`
// 추천 서버가 늦으면 기다리지 않고 직접 찾기 길을 보여 준다.
export const RECOMMENDATION_TIMEOUT_MS = 15_000

// 개인화 AI 메뉴 추천(SCR-24). Spring 이 AI 추천 서버 /v1/recommend 를 대신 호출한다.
export const getMyMenuRecommendation = async (
    topK = 5,
    options: { recentMode?: RecentMode; refresh?: boolean } = {}
): Promise<MenuRecommendation> => {
    const res = await client.get<BaseResponse<MenuRecommendation>>(
        `${BASE()}/me`,
        {
            params: {
                topK,
                recentMode: options.recentMode ?? 'EXCLUDE',
                refresh: options.refresh ?? false
            },
            timeout: RECOMMENDATION_TIMEOUT_MS
        }
    )
    return res.data.data ?? { items: [], excludedCodes: [] }
}

export const getMenuRecommendation = async (
    id: number
): Promise<MenuRecommendationDetail> => {
    const res = await client.get<BaseResponse<MenuRecommendationDetail>>(
        `${BASE()}/${id}`
    )
    return res.data.data
}

// 고르기는 식사 기록이 아니다(BR-14). 다시 고르면 마지막 것으로 바뀐다.
export const selectRecommendedMenu = async (
    id: number,
    code: string
): Promise<MenuRecommendationDetail> => {
    const res = await client.post<BaseResponse<MenuRecommendationDetail>>(
        `${BASE()}/${id}/selection`,
        { code }
    )
    return res.data.data
}

// NOT_INTERESTED 는 code 필수, GOOD/BAD 는 code 없이 보낸다.
export const sendRecommendationFeedback = async (
    id: number,
    type: RecommendationFeedbackType,
    code?: string
): Promise<MenuRecommendationDetail> => {
    const res = await client.post<BaseResponse<MenuRecommendationDetail>>(
        `${BASE()}/${id}/feedback`,
        type === 'NOT_INTERESTED' ? { type, code } : { type }
    )
    return res.data.data
}

// '관심 없음' 되돌리기.
export const undoNotInterested = async (
    id: number,
    code: string
): Promise<MenuRecommendationDetail> => {
    const res = await client.delete<BaseResponse<MenuRecommendationDetail>>(
        `${BASE()}/${id}/feedback`,
        { params: { type: 'NOT_INTERESTED', code } }
    )
    return res.data.data
}

// 좋아요·별로예요 취소. 지울 것이 없어도 성공.
export const removeRating = async (
    id: number,
    type: RecommendationRating
): Promise<MenuRecommendationDetail> => {
    const res = await client.delete<BaseResponse<MenuRecommendationDetail>>(
        `${BASE()}/${id}/feedback`,
        { params: { type } }
    )
    return res.data.data
}

export const getMyRecommendationHistory = async (
    page = 0,
    size = 20
): Promise<MenuRecommendationHistoryPage> => {
    const res = await client.get<BaseResponse<MenuRecommendationHistoryPage>>(
        `${BASE()}/me/history`,
        { params: { page, size } }
    )
    return (
        res.data.data ?? {
            content: [],
            number: page,
            last: true,
            totalElements: 0
        }
    )
}

/** 추천을 못 받은 이유: 추천 서버 장애(5xx)·시간 초과·네트워크·그 밖. */
export type RecommendationFailure = 'server' | 'timeout' | 'network' | 'other'

export const recommendationFailure = (e: unknown): RecommendationFailure => {
    if (!isAxiosError(e)) return 'other'
    if (e.code === 'ECONNABORTED' || e.code === 'ETIMEDOUT') return 'timeout'
    const status = e.response?.status
    if (!e.response) return 'network'
    if (status && status >= 500) return 'server'
    return 'other'
}

export const recommendationFailureMessage = (e: unknown): string => {
    switch (recommendationFailure(e)) {
        case 'server':
            return '메뉴 추천 서버에 연결하지 못했어요.'
        case 'timeout':
            return '추천이 너무 오래 걸려요.'
        case 'network':
            return '인터넷 연결이 불안정해요.'
        default:
            return '추천을 불러오지 못했어요.'
    }
}
