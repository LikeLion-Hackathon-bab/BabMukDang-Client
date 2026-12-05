import { describe, expect, it } from 'vitest'
import { pasteOverflows, shouldShowCount } from './charLimit'

describe('글자 수 안내(AX-07)', () => {
    it('한도의 80%부터 보인다', () => {
        expect(shouldShowCount(399, 500)).toBe(false)
        expect(shouldShowCount(400, 500)).toBe(true)
        expect(shouldShowCount(10)).toBe(false)
    })
    it('붙여넣어 한도를 넘으면 잘린다고 본다. 선택한 부분은 빼고 센다', () => {
        expect(
            pasteOverflows('a'.repeat(490), 'b'.repeat(20), 490, 490, 500)
        ).toBe(true)
        expect(
            pasteOverflows('a'.repeat(490), 'b'.repeat(20), 0, 20, 500)
        ).toBe(false)
        expect(pasteOverflows('', 'b'.repeat(700), 0, 0, undefined)).toBe(false)
    })
})
