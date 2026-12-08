// 글 고치기(EditPostPage)의 순수 계산: 끼니 시각, 태그 목록, 바뀐 것이 있는지, 고른 식당 값.
import type { ArticleTagResponse } from '@/apis/article'
import type { RestaurantInfo } from '@/apis/dto'
import { mealTimeMap, mealTimeTextArr, toMealTimeLabel } from '@/constants/post'
import { refFromDoc } from '@/lib/placeRef'

// 친구가 거절했거나 스스로 푼 태그. 다시 태그할 수 없다
const CLOSED_BY_FRIEND = new Set(['DECLINED', 'REMOVED'])

/** 글의 끼니 시각. 서버 문자열이면 그대로, 옛 객체면 선택지 시각으로, 모르면 점심 */
export const originalMealTimeOf = (mealTime: unknown): string => {
    if (typeof mealTime === 'string') return mealTime
    const label = toMealTimeLabel(mealTime)
    return label ? mealTimeMap[label] : '12:00:00'
}

/** 끼니 버튼을 누르면 다음 끼니(아침 → … → 야식 → 아침) */
export const nextMealTime = (mealTime: string): string => {
    const label = toMealTimeLabel(mealTime) ?? '끼니'
    const i = mealTimeTextArr.indexOf(label)
    const next = mealTimeTextArr[(i + 1) % mealTimeTextArr.length]
    return mealTimeMap[next as keyof typeof mealTimeMap]
}

/** 지금 걸려 있는(대기·수락) 태그의 사람 */
export const activeTagIdsOf = (tags: ArticleTagResponse[]) =>
    tags
        .filter(t => t.status === 'PENDING' || t.status === 'ACCEPTED')
        .map(t => t.memberId)

/** 태그를 거절했거나 스스로 푼 사람 */
export const refusedTagIdsOf = (tags: ArticleTagResponse[]) =>
    new Set(
        tags.filter(t => CLOSED_BY_FRIEND.has(t.status)).map(t => t.memberId)
    )

export const toggleId = (ids: number[], id: number) =>
    ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id]

const sameIds = (a: number[], b: number[]) =>
    a.length === b.length && a.every(id => b.includes(id))

/** 처음 값과 견줘 고친 것이 있는지. 바뀐 게 없으면 저장 버튼을 끄고 나가기 확인도 하지 않는다 */
export function isPostEdited(v: {
    hasNewPhoto: boolean
    mealTime: string
    originalMealTime: string
    restaurant: RestaurantInfo | null
    originalRestaurant: RestaurantInfo | null | undefined
    tagIds: number[]
    activeTagIds: number[]
}) {
    return (
        v.hasNewPhoto ||
        v.mealTime !== v.originalMealTime ||
        (v.restaurant?.placeId ?? null) !==
            (v.originalRestaurant?.placeId ?? null) ||
        (v.restaurant?.label?.trim() || null) !==
            (v.originalRestaurant?.label?.trim() || null) ||
        !sameIds(v.tagIds, v.activeTagIds)
    )
}

// 카카오 이름·주소·좌표는 보내지 않는다. 장소 ID·링크와 사용자가 친 검색어만(TimeToEat #485, C-KP1)
export const toRestaurantInfo = (
    p: { id: string; place_url: string; category_group_code: string },
    query: string
): RestaurantInfo => {
    const ref = refFromDoc(p, query)
    return {
        placeId: p.id,
        placeUrl: ref.placeUrl,
        query: ref.query || undefined
    }
}
