import { client } from './client'
import type { BaseResponse } from './dto'

export interface MenuRecommendationItem {
    code: string | null
    label: string
    score: number | null
    reasons: string[]
}

export interface MenuRecommendation {
    items: MenuRecommendationItem[]
    excludedCodes: string[]
}

// 개인화 AI 메뉴 추천(SCR-24). Spring 이 AI 추천 서버 /v1/recommend 를 대신 호출한다.
export const getMyMenuRecommendation = async (
    topK = 5
): Promise<MenuRecommendation> => {
    const res = await client.get<BaseResponse<MenuRecommendation>>(
        `${import.meta.env.VITE_BASE_API_URL}/recommendations/me`,
        { params: { topK } }
    )
    return res.data.data ?? { items: [], excludedCodes: [] }
}
