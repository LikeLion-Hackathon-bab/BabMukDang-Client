import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    appealTokenFrom,
    clearAppealToken,
    isSuspendedPath,
    rememberAppealToken,
    storedAppealToken
} from './appealToken'

function memoryStorage(): Storage {
    const map = new Map<string, string>()
    return {
        get length() {
            return map.size
        },
        clear: () => map.clear(),
        getItem: k => map.get(k) ?? null,
        key: i => [...map.keys()][i] ?? null,
        removeItem: k => void map.delete(k),
        setItem: (k, v) => void map.set(k, String(v))
    }
}

beforeEach(() => vi.stubGlobal('sessionStorage', memoryStorage()))
afterEach(() => vi.unstubAllGlobals())

describe('이의 제기 토큰(C-UX14)', () => {
    it('403 응답 본문에서 토큰만 꺼낸다', () => {
        expect(
            appealTokenFrom({
                code: 'MEMBER_SUSPENDED',
                data: { appealToken: 'a.b.c' }
            })
        ).toBe('a.b.c')
        expect(appealTokenFrom({ code: 'MEMBER_SUSPENDED' })).toBeNull()
        expect(appealTokenFrom({ data: { appealToken: 3 } })).toBeNull()
        expect(appealTokenFrom(undefined)).toBeNull()
    })

    it('25분 동안만 쓰고 지난 것은 지운다', () => {
        rememberAppealToken('t1', 1_000)
        expect(storedAppealToken(1_000 + 24 * 60_000)).toBe('t1')
        expect(storedAppealToken(1_000 + 26 * 60_000)).toBeNull()
        expect(storedAppealToken(1_000)).toBeNull()
    })

    it('시계가 뒤로 가면 쓰지 않는다', () => {
        rememberAppealToken('t2', 10_000)
        expect(storedAppealToken(5_000)).toBeNull()
    })

    it('지우기와 정지 화면 주소', () => {
        rememberAppealToken('t3')
        clearAppealToken()
        expect(storedAppealToken()).toBeNull()
        expect(isSuspendedPath('/suspended')).toBe(true)
        expect(isSuspendedPath('/suspended/')).toBe(true)
        expect(isSuspendedPath('/suspendedx')).toBe(false)
    })

    it('저장소가 망가진 값이면 무시한다', () => {
        sessionStorage.setItem('bmd-appeal-token', '{oops')
        expect(storedAppealToken()).toBeNull()
    })
})
