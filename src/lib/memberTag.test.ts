import { describe, expect, it } from 'vitest'
import { memberTag, nameWithTag, sameNameIds } from './memberTag'

describe('같은 닉네임 구분 번호', () => {
    it('같은 회원은 늘 같은 번호, 다른 회원은 다른 번호', () => {
        expect(memberTag(17)).toBe(memberTag('17'))
        const seen = new Set<string>()
        for (let id = 1; id <= 20000; id++) seen.add(memberTag(id))
        expect(seen.size).toBe(20000)
    })

    it('회원 번호를 그대로 보이지 않는다', () => {
        expect(memberTag(7)).not.toBe('#0007')
        expect(memberTag(7)).toMatch(/^#\d{4}$/)
        expect(memberTag(123456)).toMatch(/^#\d{6}$/)
    })

    it('잘못된 번호는 빈 문자열', () => {
        expect(memberTag(0)).toBe('')
        expect(memberTag(-3)).toBe('')
        expect(memberTag('x')).toBe('')
    })

    it('목록 안에서 이름이 겹치는 사람만 고른다', () => {
        const ids = sameNameIds([
            { id: 1, name: '한지우' },
            { id: 2, name: '한지우 ' },
            { id: 3, name: '김서윤' },
            { id: 3, name: '김서윤' }
        ])
        expect([...ids].sort()).toEqual(['1', '2'])
    })

    it('겹치는 사람만 이름 뒤에 번호를 붙인다', () => {
        const same = new Set(['2'])
        expect(nameWithTag('이서연', 2, same)).toBe(`이서연 ${memberTag(2)}`)
        expect(nameWithTag('김민준', 1, same)).toBe('김민준')
    })
})
