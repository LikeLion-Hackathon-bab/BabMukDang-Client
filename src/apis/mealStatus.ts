import { client } from './client'
import { BaseResponse } from './dto'

// Spring MealStatusResponse (GET /api/v1/members/me/meal-status)
export interface MealStatusResponse {
    status: 'FED' | 'FASTING'
    lastMealAt: string | null
    fastingMinutes: number
    fastingHours: number
    secondsToAutoOff: number
}

// Spring UpdateMealStatusRequest.Action: ATE_NOW(배불러요) / SET_OFF(배고파요)
export type MealStatusAction = 'ATE_NOW' | 'SET_OFF'

export const getMyMealStatus = async (): Promise<
    BaseResponse<MealStatusResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/meal-status`
    )
    return res.data
}

export const updateMyMealStatus = async (
    action: MealStatusAction
): Promise<void> => {
    await client.patch(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/meal-status`,
        { action }
    )
}
