import { describe, expect, it } from 'vitest'
import { exclusionsFromList, splitExclusions } from './menuExclusion'

const m = (code: string, label = code) => ({ code, label })

describe('splitExclusions', () => {
    it('친구 목록에 있는 메뉴를 내가 빼도 내 선택으로 센다', () => {
        // 예전 화면은 뺀 사람 id 를 메뉴 주인 목록에 붙여서 이 선택이 안 보였다
        const ex = exclusionsFromList([
            { userId: 1, exclusions: [m('A'), m('B')] },
            { userId: '2', exclusions: [m('C')] }
        ])
        const r = splitExclusions(ex, '1')
        expect([...r.mine.keys()]).toEqual(['A', 'B'])
        expect([...r.byOthers]).toEqual(['C'])
        expect(r.totalOut).toBe(3)
    })
    it('같은 메뉴를 나와 친구가 함께 빼면 한 번만 센다', () => {
        const ex = exclusionsFromList([
            { userId: '1', exclusions: [m('A')] },
            { userId: '2', exclusions: [m('A')] }
        ])
        expect(splitExclusions(ex, '1').totalOut).toBe(1)
    })
    it('아무도 안 뺐으면 0개', () => {
        expect(splitExclusions({}, '1').totalOut).toBe(0)
        expect(exclusionsFromList([{ userId: '1' }])).toEqual({ '1': [] })
    })
})
