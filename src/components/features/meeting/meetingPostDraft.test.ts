import { describe, expect, it } from 'vitest'

import type { MeetingResponse } from '@/apis/meeting'
import { draftFromMeeting } from './meetingPostDraft'

const meeting: Pick<
    MeetingResponse,
    'participants' | 'time' | 'restaurant' | 'place'
> = {
    participants: [
        { userId: 1, name: '민준' },
        { userId: 2, name: '서연' },
        { userId: 3, name: '지우' }
    ],
    time: '12월 4일 12:30',
    restaurant: '초밥 식당',
    place: {
        placeId: '12345',
        placeUrl: 'https://place.map.kakao.com/12345',
        restaurantRef: { query: '초밥', placeId: '12345' }
    }
}

// 끝난 밥약 → 같이 먹은 밥 인증 초안(D-01)
describe('draftFromMeeting', () => {
    it('나를 빼고 지금 친구인 참가자만 태그한다', () => {
        const d = draftFromMeeting(meeting, 1, [2, 9])
        expect(d.taggedMemberIds).toEqual([2])
    })

    it('약속 시각의 끼니 대표 시각을 넣는다', () => {
        expect(draftFromMeeting(meeting, 1, []).mealTime).toBe('12:00:00')
        expect(
            draftFromMeeting({ ...meeting, time: '12월 4일 19:00' }, 1, [])
                .mealTime
        ).toBe('18:00:00')
        expect(
            draftFromMeeting({ ...meeting, time: '2026-12-04T08:10:00' }, 1, [])
                .mealTime
        ).toBe('09:00:00')
    })

    it('시각을 못 읽으면 지금 한국 시각의 끼니', () => {
        const d = draftFromMeeting(
            { ...meeting, time: '곧' },
            1,
            [],
            new Date('2026-12-05T13:30:00Z')
        )
        expect(d.mealTime).toBe('20:00:00')
    })

    it('장소 ID 가 있으면 식당을 미리 고르고 이름은 밥약 글자를 쓴다', () => {
        expect(draftFromMeeting(meeting, 1, []).restaurant).toEqual({
            placeId: '12345',
            placeUrl: 'https://place.map.kakao.com/12345',
            query: '초밥',
            label: '초밥 식당'
        })
    })

    it('장소 ID 가 없으면 식당은 비우고 이름만 남긴다', () => {
        const d = draftFromMeeting({ ...meeting, place: null }, 1, [])
        expect(d.restaurant).toBeNull()
        expect(d.restaurantLabel).toBe('초밥 식당')
    })

    it('태그는 서버 상한 30명까지', () => {
        const many = Array.from({ length: 40 }, (_, i) => ({
            userId: i + 10,
            name: `친구${i}`
        }))
        const d = draftFromMeeting(
            { ...meeting, participants: many },
            1,
            many.map(p => p.userId)
        )
        expect(d.taggedMemberIds).toHaveLength(30)
    })
})
