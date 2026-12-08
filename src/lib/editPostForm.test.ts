import { describe, expect, it } from 'vitest'
import type { ArticleTagResponse } from '@/apis/article'
import {
    activeTagIdsOf,
    isPostEdited,
    nextMealTime,
    originalMealTimeOf,
    refusedTagIdsOf,
    toRestaurantInfo,
    toggleId
} from './editPostForm'

const tag = (
    memberId: number,
    status: ArticleTagResponse['status']
): ArticleTagResponse => ({
    tagId: memberId,
    articleId: 1,
    memberId,
    username: `u${memberId}`,
    profileImageUrl: null,
    status
})

describe('끼니 시각', () => {
    it('서버 문자열은 그대로, 옛 객체는 선택지 시각으로, 모르면 점심', () => {
        expect(originalMealTimeOf('18:00:00')).toBe('18:00:00')
        expect(originalMealTimeOf({ hour: 9, minute: 0 })).toBe('09:00:00')
        expect(originalMealTimeOf(null)).toBe('12:00:00')
        expect(originalMealTimeOf({ hour: 3, minute: 7 })).toBe('12:00:00')
    })
    it('누를 때마다 다음 끼니, 야식 다음은 아침, 모르는 시각이면 아침부터', () => {
        expect(nextMealTime('09:00:00')).toBe('11:00:00')
        expect(nextMealTime('20:00:00')).toBe('09:00:00')
        expect(nextMealTime('03:07:00')).toBe('09:00:00')
    })
})

describe('태그', () => {
    const tags = [
        tag(1, 'PENDING'),
        tag(2, 'ACCEPTED'),
        tag(3, 'DECLINED'),
        tag(4, 'REMOVED')
    ]
    it('대기·수락만 지금 태그로, 거절·스스로 푼 사람은 다시 못 고르게', () => {
        expect(activeTagIdsOf(tags)).toEqual([1, 2])
        expect([...refusedTagIdsOf(tags)]).toEqual([3, 4])
    })
    it('누르면 넣고 빼기', () => {
        expect(toggleId([1, 2], 2)).toEqual([1])
        expect(toggleId([1], 5)).toEqual([1, 5])
    })
})

describe('고친 것이 있는지', () => {
    const base = {
        hasNewPhoto: false,
        mealTime: '12:00:00',
        originalMealTime: '12:00:00',
        restaurant: { placeId: '10', label: '국밥집' },
        originalRestaurant: { placeId: '10', label: '국밥집 ' },
        tagIds: [2, 1],
        activeTagIds: [1, 2]
    }
    it('태그 순서·이름 앞뒤 빈칸만 다르면 안 고친 것', () => {
        expect(isPostEdited(base)).toBe(false)
    })
    it.each([
        ['새 사진', { hasNewPhoto: true }],
        ['끼니', { mealTime: '18:00:00' }],
        ['식당', { restaurant: { placeId: '11', label: '국밥집' } }],
        ['보일 이름', { restaurant: { placeId: '10', label: '' } }],
        ['식당 지움', { restaurant: null }],
        ['태그 더함', { tagIds: [1, 2, 3] }],
        ['태그 바꿈', { tagIds: [1, 3] }]
    ])('%s', (_name, over) => {
        expect(isPostEdited({ ...base, ...over })).toBe(true)
    })
})

describe('고른 식당 값', () => {
    it('장소 ID·링크·검색어만 남긴다', () => {
        expect(
            toRestaurantInfo(
                {
                    id: '12345',
                    place_url: 'http://place.map.kakao.com/12345',
                    category_group_code: 'FD6'
                },
                '  회사 앞   국밥 '
            )
        ).toEqual({
            placeId: '12345',
            placeUrl: 'http://place.map.kakao.com/12345',
            query: '회사 앞 국밥'
        })
    })
})
