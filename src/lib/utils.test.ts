import { describe, expect, it } from 'vitest'

import { cn } from './utils'

// C-UI4: 글자 묶음·숫자 클래스를 글자색과 다른 무리로 본다
describe('cn', () => {
    it('글자 묶음과 글자색을 함께 남긴다', () => {
        expect(cn('text-body2-medium text-gray-5')).toBe(
            'text-body2-medium text-gray-5'
        )
        expect(cn('text-caption-regular', 'text-primary-700')).toBe(
            'text-caption-regular text-primary-700'
        )
        expect(cn('text-12 text-white')).toBe('text-12 text-white')
    })

    it('같은 무리는 뒤의 것만 남긴다', () => {
        expect(cn('text-body1-semibold', 'text-body2-medium')).toBe(
            'text-body2-medium'
        )
        expect(cn('text-14', 'text-caption-medium')).toBe('text-caption-medium')
        expect(cn('text-gray-5', 'text-gray-8')).toBe('text-gray-8')
        expect(cn('rounded-8', 'rounded-12')).toBe('rounded-12')
        expect(cn('rounded-t-16', 'rounded-t-20')).toBe('rounded-t-20')
        expect(cn('rounded-12', 'rounded-full')).toBe('rounded-full')
    })
})
