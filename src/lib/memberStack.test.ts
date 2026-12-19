import { describe, expect, it } from 'vitest'
import { namesWithMore, stackMembers } from './memberStack'

const ten = Array.from({ length: 10 }, (_, i) => i + 1)

describe('stackMembers', () => {
    it('다 들어가면 모두 보이고 남은 수는 0', () => {
        expect(stackMembers([1, 2, 3, 4], 4)).toEqual({
            shown: [1, 2, 3, 4],
            more: 0
        })
        expect(stackMembers([], 4)).toEqual({ shown: [], more: 0 })
    })

    it('넘치면 마지막 칸을 +N 으로 쓴다', () => {
        expect(stackMembers(ten, 4)).toEqual({ shown: [1, 2, 3], more: 7 })
        expect(stackMembers([1, 2, 3, 4, 5], 4)).toEqual({
            shown: [1, 2, 3],
            more: 2
        })
    })

    it('칸이 1보다 작으면 1칸으로 본다', () => {
        expect(stackMembers([1, 2], 0)).toEqual({ shown: [], more: 2 })
    })
})

describe('namesWithMore', () => {
    it('다 들어가면 쉼표로만 잇는다', () => {
        expect(namesWithMore(['가', '나', '다'], 3)).toBe('가, 나, 다')
    })

    it('넘치면 사진 칸과 같은 앞 이름과 남은 수', () => {
        expect(namesWithMore(['가', '나', '다', '라', '마'], 4)).toBe(
            '가, 나, 다 외 2명'
        )
        expect(namesWithMore(['가', '나', '다', '라'], 4)).toBe(
            '가, 나, 다, 라'
        )
    })
})
