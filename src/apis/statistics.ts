import { client } from './client'
import { BaseResponse } from './dto'

/** GET /members/me/statistics 응답. 날짜는 한국 날짜, 양끝 포함 */
export interface MyStatistics {
    from: string
    to: string
    mealCount: number
    taggedCount: number
    togetherCount: number
    mealDays: number
    meetingsCompleted: number
    topFoods: { code: string; label: string; count: number }[]
    timeOfDay: {
        breakfast: number
        lunch: number
        dinner: number
        lateNight: number
    }
}

export const getMyStatistics = async (range: {
    from: string
    to: string
}): Promise<BaseResponse<MyStatistics>> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/statistics`,
        { params: { from: range.from, to: range.to } }
    )
    return res.data as BaseResponse<MyStatistics>
}
