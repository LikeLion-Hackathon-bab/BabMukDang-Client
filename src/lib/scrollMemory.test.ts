import { beforeEach, describe, expect, it } from 'vitest'
import {
    MAX_ENTRIES,
    canReach,
    flushScrollMemory,
    readScrollMemory,
    resetScrollMemoryForTest,
    writeScrollMemory
} from './scrollMemory'

function fakeSession() {
    const data = new Map<string, string>()
    const s = {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
        clear: () => data.clear()
    }
    ;(globalThis as unknown as { window: unknown }).window = {
        sessionStorage: s
    }
    return data
}

describe('scrollMemory (ST-01)', () => {
    beforeEach(() => {
        fakeSession()
        resetScrollMemoryForTest()
    })

    it('칸별로 위치를 적고 읽는다', () => {
        writeScrollMemory('a', 1395.4)
        writeScrollMemory('b', 0)
        expect(readScrollMemory('a')).toBe(1395)
        expect(readScrollMemory('b')).toBe(0)
        expect(readScrollMemory('c')).toBeNull()
    })

    it('flush 뒤에는 새로고침(메모리 초기화)해도 남는다', () => {
        writeScrollMemory('a', 800)
        flushScrollMemory()
        resetScrollMemoryForTest()
        expect(readScrollMemory('a')).toBe(800)
    })

    it('최근 칸만 남긴다', () => {
        for (let i = 0; i < MAX_ENTRIES + 5; i++) writeScrollMemory(`k${i}`, i)
        expect(readScrollMemory('k0')).toBeNull()
        expect(readScrollMemory(`k${MAX_ENTRIES + 4}`)).toBe(MAX_ENTRIES + 4)
    })

    it('깨진 저장값은 무시한다', () => {
        const data = fakeSession()
        data.set('bmd.mainScroll', '{not json')
        resetScrollMemoryForTest()
        expect(readScrollMemory('a')).toBeNull()
        data.set(
            'bmd.mainScroll',
            JSON.stringify([
                ['a', -3],
                ['b', 'x'],
                ['c', 5]
            ])
        )
        resetScrollMemoryForTest()
        expect(readScrollMemory('a')).toBeNull()
        expect(readScrollMemory('c')).toBe(5)
    })

    it('높이가 모자라면 아직 되돌리지 않는다', () => {
        expect(canReach(1400, 1000, 800)).toBe(false)
        expect(canReach(1400, 2200, 800)).toBe(true)
        expect(canReach(0, 800, 800)).toBe(true)
    })
})
