import { describe, expect, it } from 'vitest'

import { menuRecommendationBasis } from './menuRecommendationBasis'

describe('menuRecommendationBasis', () => {
    it('취향·기록을 반영했을 때만 취향을 봤다고 말한다', () => {
        expect(menuRecommendationBasis(true).text).toContain('취향')
        expect(menuRecommendationBasis(true).askTaste).toBe(false)
    })
    it('새 계정이면 반영할 정보가 없다고 말하고 취향 등록을 권한다', () => {
        const b = menuRecommendationBasis(false)
        expect(b.text).toContain('아직')
        expect(b.askTaste).toBe(true)
    })
    it('최근 식사만 있고 취향이 없으면 취향을 봤다고 말하지 않고 등록을 권한다', () => {
        const b = menuRecommendationBasis(true, false)
        expect(b.text).not.toContain('내 음식 취향')
        expect(b.askTaste).toBe(true)
    })
    it('옛 서버처럼 값이 없으면 취향을 봤다고 단정하지 않는다', () => {
        const b = menuRecommendationBasis(undefined)
        expect(b.text).not.toContain('취향')
        expect(b.askTaste).toBe(false)
    })
})
