import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
    clearInviteDraft,
    menuInviteDraft,
    peekInviteDraft,
    saveInviteDraft
} from './sendFlow'

// node 환경이라 sessionStorage 를 흉내 낸다.
const store = new Map<string, string>()
beforeEach(() => {
    store.clear()
    vi.stubGlobal('sessionStorage', {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
        removeItem: (k: string) => void store.delete(k)
    })
})
afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
})

describe('AI 추천 메뉴로 초대 문구 미리 채우기', () => {
    it('메뉴 이름을 넣은 문구를 만든다', () => {
        expect(menuInviteDraft(' 비빔밥 ')).toBe('오늘 비빔밥 어때? 같이 먹자!')
    })

    it('100자를 넘지 않는다', () => {
        expect(menuInviteDraft('가'.repeat(200)).length).toBe(100)
    })

    it('여러 번 읽어도 같고, 지우면 없다', () => {
        saveInviteDraft('오늘 우동 어때? 같이 먹자!')
        expect(peekInviteDraft()).toBe('오늘 우동 어때? 같이 먹자!')
        expect(peekInviteDraft()).toBe('오늘 우동 어때? 같이 먹자!')
        clearInviteDraft()
        expect(peekInviteDraft()).toBeNull()
    })

    it('10분이 지나면 쓰지 않는다', () => {
        vi.useFakeTimers()
        vi.setSystemTime(new Date('2026-12-05T00:00:00Z'))
        saveInviteDraft('오늘 우동 어때? 같이 먹자!')
        vi.setSystemTime(new Date('2026-12-05T00:10:01Z'))
        expect(peekInviteDraft()).toBeNull()
    })

    it('깨진 값은 무시한다', () => {
        store.set('invite.draft', '{oops')
        expect(peekInviteDraft()).toBeNull()
    })
})
