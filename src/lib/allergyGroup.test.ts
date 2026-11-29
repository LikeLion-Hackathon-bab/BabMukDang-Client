import { describe, expect, it } from 'vitest'
import { ALLERGY_OPTIONS } from '@/apis/foodCodes'
import { allergyGroupNotice, allergyGroupOf } from './allergyGroup'

describe('allergyGroupOf', () => {
    it('선택지 이름은 그 선택지로', () => {
        expect(allergyGroupOf('갑각류')?.code).toBe('90020005')
        expect(allergyGroupOf(' 견과 류 ')?.code).toBe('90020004')
    })
    it('식약처 표시 대상 재료는 묶음으로', () => {
        expect(allergyGroupOf('새우')?.label).toBe('갑각류')
        expect(allergyGroupOf('게')?.label).toBe('갑각류')
        expect(allergyGroupOf('우유')?.label).toBe('유제품')
        expect(allergyGroupOf('땅콩')?.label).toBe('견과류')
        expect(allergyGroupOf('잣')?.label).toBe('견과류')
        expect(allergyGroupOf('고등어')?.label).toBe('생선')
        expect(allergyGroupOf('밀')?.label).toBe('밀가루')
        expect(allergyGroupOf('알류')?.label).toBe('계란')
    })
    it('묶음이 없는 재료와 빈 값은 그대로 둔다', () => {
        expect(allergyGroupOf('메밀')).toBeUndefined()
        expect(allergyGroupOf('복숭아')).toBeUndefined()
        expect(allergyGroupOf('돼지고기')).toBeUndefined()
        expect(allergyGroupOf('새우깡')).toBeUndefined()
        expect(allergyGroupOf('  ')).toBeUndefined()
    })
    it('넘겨준 선택지 안에서만 찾는다', () => {
        const allergyOnly = ALLERGY_OPTIONS.filter(o => o.kind === 'allergy')
        expect(allergyGroupOf('내장류', allergyOnly)).toBeUndefined()
        expect(allergyGroupOf('내장류')?.kind).toBe('dislike')
    })
})

describe('allergyGroupNotice', () => {
    it('받침에 맞는 조사', () => {
        expect(allergyGroupNotice('새우', allergyGroupOf('새우')!)).toBe(
            '새우를 넣고 갑각류도 함께 선택했어요.'
        )
        expect(allergyGroupNotice('땅콩', allergyGroupOf('땅콩')!)).toBe(
            '땅콩을 넣고 견과류도 함께 선택했어요.'
        )
        expect(allergyGroupNotice('달걀', allergyGroupOf('달걀')!)).toBe(
            '달걀을 넣고 계란도 함께 선택했어요.'
        )
    })
    it('받침 없는 말 뒤에는 를', () => {
        expect(allergyGroupNotice('우유', allergyGroupOf('우유')!)).toBe(
            '우유를 넣고 유제품도 함께 선택했어요.'
        )
    })
    it('선택지 이름 그대로면 안내 없음', () => {
        expect(allergyGroupNotice('생선', allergyGroupOf('생선')!)).toBeNull()
    })
})
