import { describe, expect, it } from 'vitest'
import {
    checkBusinessNumber,
    formatBusinessNumber,
    isValidBusinessNumber
} from './businessNumber'

describe('사업자등록번호 검증 숫자', () => {
    it('맞는 번호는 하이픈·공백이 있어도 통과한다', () => {
        expect(isValidBusinessNumber('123-45-67891')).toBe(true)
        expect(isValidBusinessNumber('1234567891')).toBe(true)
        expect(isValidBusinessNumber(' 123 45 67891 ')).toBe(true)
    })
    it('마지막 자리가 틀리면 막는다', () => {
        expect(isValidBusinessNumber('123-45-67890')).toBe(false)
        expect(isValidBusinessNumber('123-45-67892')).toBe(false)
    })
    it('자릿수·다른 글자는 막는다', () => {
        expect(isValidBusinessNumber('123-45-6789')).toBe(false)
        expect(isValidBusinessNumber('123-45-678911')).toBe(false)
        expect(isValidBusinessNumber('123.45.67891')).toBe(false)
        expect(isValidBusinessNumber('12345a67891')).toBe(false)
    })
    it('입력 중 모양을 맞춘다', () => {
        expect(formatBusinessNumber('12')).toBe('12')
        expect(formatBusinessNumber('1234')).toBe('123-4')
        expect(formatBusinessNumber('123456')).toBe('123-45-6')
        expect(formatBusinessNumber('1234567891999')).toBe('123-45-67891')
    })
    it('상태를 나눈다', () => {
        expect(checkBusinessNumber('')).toBe('empty')
        expect(checkBusinessNumber('123-45')).toBe('short')
        expect(checkBusinessNumber('123-45-67890')).toBe('invalid')
        expect(checkBusinessNumber('123-45-67891')).toBe('ok')
    })
})
