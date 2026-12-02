import { describe, expect, it } from 'vitest'

import { isAiRecommended, menuPlaceOf } from './menuRecommendation'

describe('메뉴 AI 추천 판단(socket-followups §11)', () => {
    it('recommended 가 있으면 그 값을 따른다', () => {
        // 기본 메뉴 코드여도 서버가 추천이라고 하면 추천
        expect(isAiRecommended({ code: '01014004', recommended: true })).toBe(
            true
        )
        // 기본 메뉴 목록에 없는 코드여도 서버가 아니라고 하면 아님
        expect(isAiRecommended({ code: 99999999, recommended: false })).toBe(
            false
        )
    })

    it('recommended 가 없으면 기본 메뉴 목록과 비교한다', () => {
        expect(isAiRecommended({ code: '01014004' })).toBe(false)
        expect(isAiRecommended({ code: 99999999 })).toBe(true)
    })

    it('recommended 가 불리언이 아니면 없는 것으로 본다', () => {
        expect(isAiRecommended({ code: '01014004', recommended: 'true' })).toBe(
            false
        )
    })
})

describe('메뉴판 약속 장소 식당(menuPlaceOf)', () => {
    it('식당 이름과 종류가 모두 있을 때만 돌려준다', () => {
        expect(
            menuPlaceOf({ place: { placeName: ' 장어명가 ', label: '장어' } })
        ).toEqual({ placeName: '장어명가', label: '장어' })
        expect(menuPlaceOf({})).toBeNull()
        expect(menuPlaceOf(null)).toBeNull()
        expect(
            menuPlaceOf({ place: { placeName: '', label: '장어' } })
        ).toBeNull()
        expect(menuPlaceOf({ place: { placeName: '집', label: 3 } })).toBeNull()
    })
})
