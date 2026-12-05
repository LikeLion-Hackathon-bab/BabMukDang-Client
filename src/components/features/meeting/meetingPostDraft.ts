import type { MeetingResponse } from '@/apis/meeting'
import type { ArticleDraft } from '@/store/articleStore'
import { mealTimeMap, mealTimeNow, mealTimeOf } from '@/constants/post'
import { parseMeetingTime } from './meetingTime'

// 서버가 글 하나에 받는 태그 수·식당 이름 길이(CreateArticleRequest, RestaurantRequest)
const MAX_TAGS = 30
const MAX_LABEL = 40

// 끝난 밥약 → 같이 먹은 밥 인증 초안(D-01).
// 태그: 나를 뺀 참가자 중 지금 친구인 사람만(친구가 아니면 서버가 태그를 거절한다).
// 끼니: 약속 시각의 끼니. 시각을 못 읽으면 지금 끼니.
// 식당: 장소 ID 가 있으면 그 식당을 미리 고르고, 이름은 밥약에 남은 글자(카카오 이름이 아님)를 쓴다.
export function draftFromMeeting(
    meeting: Pick<
        MeetingResponse,
        'participants' | 'time' | 'restaurant' | 'place'
    >,
    myId: number | null,
    friendIds: Iterable<number>,
    now: Date = new Date()
): ArticleDraft {
    const friends = new Set(friendIds)
    const taggedMemberIds: number[] = []
    for (const p of meeting.participants) {
        if (p.userId === myId || !friends.has(p.userId)) continue
        if (taggedMemberIds.includes(p.userId)) continue
        if (taggedMemberIds.length >= MAX_TAGS) break
        taggedMemberIds.push(p.userId)
    }

    const parts = parseMeetingTime(meeting.time)
    const label =
        (parts?.hour !== undefined &&
            mealTimeOf(parts.hour, parts.minute ?? 0)) ||
        mealTimeNow(now)

    const restaurantLabel =
        meeting.restaurant?.trim().replace(/\s+/g, ' ').slice(0, MAX_LABEL) ||
        undefined
    const ref = meeting.place?.restaurantRef
    const placeId = meeting.place?.placeId ?? ref?.placeId ?? null
    const restaurant =
        placeId && /^\d{1,20}$/.test(placeId)
            ? {
                  placeId,
                  placeUrl: meeting.place?.placeUrl ?? ref?.placeUrl ?? null,
                  query: ref?.query ?? null,
                  label: restaurantLabel ?? null
              }
            : null

    return {
        taggedMemberIds,
        mealTime: mealTimeMap[label],
        restaurant,
        restaurantLabel
    }
}
