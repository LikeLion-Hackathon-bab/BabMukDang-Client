import { describe, expect, it } from 'vitest'
import { cutText } from './cutText'

describe('cutText', () => {
    it('한글은 6자까지', () => {
        expect(cutText('가나다라마바사', 6)).toBe('가나다라마바')
    })
    it('이모지를 반으로 자르지 않는다', () => {
        const r = cutText('가나다라마😀', 6)
        expect(r).toBe('가나다라마')
        expect(r.length).toBeLessThanOrEqual(6)
    })
    it('짧으면 그대로', () => {
        expect(cutText('밥😀', 6)).toBe('밥😀')
    })
})
