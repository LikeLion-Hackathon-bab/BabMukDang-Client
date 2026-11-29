import { client } from './client'
import type { BaseResponse } from './dto'

export interface MenuRecommendationItem {
    code: string | null
    label: string
    score: number | null
    // 서버가 확인한 사실만 담는다. 근거가 없으면 빈 목록
    reasons: string[]
}

export interface MenuRecommendation {
    items: MenuRecommendationItem[]
    excludedCodes: string[]
    // 등록한 취향·알레르기나 최근 3일 식사 기록을 반영했는가. 옛 서버는 주지 않는다
    personalized?: boolean
    // 그중 등록한 취향·알레르기를 반영했는가
    tasteApplied?: boolean
    // 등록한 알레르기로 메뉴를 걸렀는가. 재료는 메뉴 이름으로 추정한 값이다
    allergyFiltered?: boolean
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
