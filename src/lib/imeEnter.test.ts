import { describe, expect, it } from 'vitest'
import { isComposingKey, isSubmitEnter } from './imeEnter'

describe('isSubmitEnter (AX-11)', () => {
    it('보통 Enter 는 보낸다', () => {
        expect(
            isSubmitEnter({
                key: 'Enter',
                keyCode: 13,
                nativeEvent: { isComposing: false }
            })
        ).toBe(true)
    })
    it('크롬 조합 중 Enter(isComposing) 는 보내지 않는다', () => {
        expect(
            isSubmitEnter({
                key: 'Enter',
                keyCode: 229,
                nativeEvent: { isComposing: true }
            })
        ).toBe(false)
    })
    it('사파리 확정 Enter(keyCode 229, isComposing false) 는 보내지 않는다', () => {
        expect(
            isSubmitEnter({
                key: 'Enter',
                keyCode: 229,
                nativeEvent: { isComposing: false }
            })
        ).toBe(false)
    })
    it('Shift+Enter 와 다른 키는 보내지 않는다', () => {
        expect(
            isSubmitEnter({ key: 'Enter', shiftKey: true, keyCode: 13 })
        ).toBe(false)
        expect(isSubmitEnter({ key: 'a', keyCode: 65 })).toBe(false)
    })
    it('네이티브 KeyboardEvent 모양도 받는다', () => {
        expect(isComposingKey({ key: 'Enter', isComposing: true })).toBe(true)
    })
})
