import { describe, expect, it } from 'vitest'

import { myVotedCandidate, voteCount, voterIds } from './voteState'

describe('표 모양 맞추기(옛 Set·새 배열·표 수)', () => {
    it('배열이면 id 목록과 길이', () => {
        expect(voterIds(['1', 2])).toEqual(['1', '2'])
        expect(voteCount(['1', '2'])).toBe(2)
    })

    it('숫자면 표 수만 안다', () => {
        expect(voterIds(3)).toEqual([])
        expect(voteCount(3)).toBe(3)
    })

    it('옛 Socket 의 Set 은 JSON 에서 {} 가 된다. 깨지지 않고 표 수는 모름', () => {
        expect(voterIds({})).toEqual([])
        expect(voteCount({})).toBeUndefined()
        expect(voteCount(null)).toBeUndefined()
        expect(voteCount(-1)).toBeUndefined()
    })

    it('표가 없는 후보(키 없음)는 모름이 아니라 배열 모양이면 0', () => {
        expect(voteCount([])).toBe(0)
    })

    it('내가 투표한 후보를 찾는다', () => {
        expect(myVotedCandidate({ a: ['2'], b: ['1', '3'] }, '1')).toBe('b')
        expect(myVotedCandidate({ a: {}, b: 2 }, '1')).toBeNull()
        expect(myVotedCandidate(undefined, '1')).toBeNull()
    })
})
