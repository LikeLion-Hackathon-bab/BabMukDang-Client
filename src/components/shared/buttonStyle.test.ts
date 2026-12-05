import { describe, expect, it } from 'vitest'

import { BUTTON_OFF, buttonClass } from './buttonStyle'

describe('버튼 모양 규칙(DS-19)', () => {
    it('기본은 진회색 md 알약', () => {
        const c = buttonClass()
        expect(c).toContain('bg-gray-7')
        expect(c).toContain('rounded-full')
        expect(c).toContain('min-h-44')
    })
    it('주황은 작은 흰 글자 대비 때문에 primary-700', () => {
        expect(buttonClass({ color: 'primary' })).toContain('bg-primary-700')
    })
    it('비활성은 색과 상관없이 같은 회색이고 투명도를 쓰지 않는다', () => {
        for (const color of ['dark', 'primary', 'weak'] as const) {
            const c = buttonClass({ color, off: true })
            expect(c).toContain(BUTTON_OFF)
            expect(c).not.toMatch(/opacity|bg-gray-7|bg-primary-700/)
        }
    })
})
