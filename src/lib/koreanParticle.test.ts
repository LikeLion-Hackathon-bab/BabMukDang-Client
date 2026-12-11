import { describe, expect, it } from 'vitest'
import { eulParticle, euroParticle, withEul, withEuro } from './koreanParticle'

describe('조사 (으)로', () => {
    it('받침이 없으면 로', () => {
        expect(withEuro('김치찌개')).toBe('김치찌개로')
        expect(withEuro('불고기')).toBe('불고기로')
    })
    it('ㄹ받침이면 로', () => {
        expect(withEuro('국물')).toBe('국물로')
        expect(withEuro('라면 한 그릇')).toBe('라면 한 그릇으로')
        expect(withEuro('순대국밥과 술')).toBe('순대국밥과 술로')
    })
    it('다른 받침이면 으로', () => {
        expect(withEuro('비빔밥')).toBe('비빔밥으로')
        expect(withEuro('냉면')).toBe('냉면으로')
        expect(withEuro('갈비탕')).toBe('갈비탕으로')
    })
    it('끝 괄호와 공백은 건너뛴다', () => {
        expect(euroParticle('김치찌개(돼지) ')).toBe('로')
        expect(euroParticle('짬뽕(특)')).toBe('으로')
    })
    it('숫자는 읽는 소리로, 영문·빈 문자열은 (으)로', () => {
        expect(euroParticle('세트1')).toBe('로')
        expect(euroParticle('세트3')).toBe('으로')
        expect(euroParticle('Pizza')).toBe('(으)로')
        expect(euroParticle('')).toBe('(으)로')
    })
})

describe('을/를', () => {
    it('받침이 있으면 을, 없으면 를', () => {
        expect(withEul('탕수육')).toBe('탕수육을')
        expect(withEul('단무지')).toBe('단무지를')
        expect(withEul('국물')).toBe('국물을')
    })
    it('끝 괄호는 건너뛰고, 숫자는 읽는 소리로, 영문·빈 문자열은 을(를)', () => {
        expect(eulParticle('만두(고기)')).toBe('를')
        expect(eulParticle('세트1')).toBe('을')
        expect(eulParticle('세트2')).toBe('를')
        expect(eulParticle('Pizza')).toBe('을(를)')
        expect(eulParticle('')).toBe('을(를)')
    })
})
