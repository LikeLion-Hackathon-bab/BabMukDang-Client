import { describe, expect, it } from 'vitest'
import {
    SWIPE_HINT_KEY,
    SWIPE_HINT_MAX_SHOWS,
    learnedSwipe,
    takeSwipeHint
} from './swipeHint'

const memory = () => {
    const m = new Map<string, string>()
    return {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v)
    }
}

describe('swipeHint', () => {
    it('처음 몇 번만 보인다', () => {
        const s = memory()
        for (let i = 0; i < SWIPE_HINT_MAX_SHOWS; i++)
            expect(takeSwipeHint(s)).toBe(true)
        expect(takeSwipeHint(s)).toBe(false)
    })

    it('한 번 밀어 열면 다시 보이지 않는다', () => {
        const s = memory()
        expect(takeSwipeHint(s)).toBe(true)
        learnedSwipe(s)
        expect(takeSwipeHint(s)).toBe(false)
    })

    it('저장소를 못 쓰면 보이지 않는다', () => {
        const broken = {
            getItem: () => {
                throw new Error('blocked')
            },
            setItem: () => {
                throw new Error('blocked')
            }
        }
        expect(takeSwipeHint(broken)).toBe(false)
        expect(() => learnedSwipe(broken)).not.toThrow()
    })

    it('이상한 값이면 보이지 않는다', () => {
        const s = memory()
        s.setItem(SWIPE_HINT_KEY, 'x')
        expect(takeSwipeHint(s)).toBe(false)
    })
})
