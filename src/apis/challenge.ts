import { client } from './client'
import { BaseResponse } from './dto'

// Spring ChallengeStatusResponse (GET /api/v1/challenges/me)
export interface ChallengeStatusResponse {
    week: {
        days: boolean[] // 오늘 포함 최근 7일, 오래된 날부터
        completed: number
        goal: number
    }
    month: { count: number; goal: number }
    weekRewardAvailable: boolean
    monthRewardAvailable: boolean
    // 이번 주기 쿠폰을 이미 받았으면 true. 받은 뒤엔 *Available 이 false 가 된다.
    weekRewardClaimed?: boolean
    monthRewardClaimed?: boolean
}

export type RewardType = 'WEEK' | 'MONTH'

export const getMyChallenge = async (): Promise<
    BaseResponse<ChallengeStatusResponse>
> => {
    const res = await client.get(
        `${import.meta.env.VITE_BASE_API_URL}/challenges/me`
    )
    return res.data
}

// POST /api/v1/challenges/me/reward?type=WEEK|MONTH (204, 400 REWARD_NOT_AVAILABLE, 409 ALREADY_CLAIMED)
export const claimChallengeReward = async (type: RewardType): Promise<void> => {
    await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/challenges/me/reward`,
        null,
        { params: { type } }
    )
}
