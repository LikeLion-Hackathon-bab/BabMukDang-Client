import { client } from './client'
import { FriendMealFilter, FriendMealListResponse } from './dto'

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
