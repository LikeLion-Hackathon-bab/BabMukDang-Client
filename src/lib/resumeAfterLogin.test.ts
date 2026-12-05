import { beforeEach, describe, expect, it } from 'vitest'
import {
    isSafeResumePath,
    rememberResumeFrom,
    rememberResumePath,
    takeResumePath
} from './resumeAfterLogin'

beforeEach(() => {
    const data = new Map<string, string>()
    ;(globalThis as unknown as { sessionStorage: Storage }).sessionStorage = {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
        clear: () => data.clear(),
        key: () => null,
        length: 0
    }
})

describe('로그인 뒤 원래 화면으로(FL-02)', () => {
    it('딥링크 경로와 쿼리를 맡겨 두고 한 번만 꺼낸다', () => {
        rememberResumeFrom('/post/1', '?from=kakao')
        expect(takeResumePath()).toBe('/post/1?from=kakao')
        expect(takeResumePath()).toBeNull()
    })

    it('첫 화면·로그인·가입·약관 경로는 맡기지 않는다', () => {
        for (const p of [
            '/',
            '/login',
            '/onboarding',
            '/onboarding/terms',
            '/prefer-menu',
            '/terms/SERVICE',
            '/invite'
        ]) {
            rememberResumeFrom(p)
            expect(takeResumePath()).toBeNull()
        }
    })

    it('다른 출처로 읽히는 경로는 맡기지도 꺼내지도 않는다', () => {
        for (const p of [
            '//evil.example/x',
            '/\\evil.example',
            'https://evil.example',
            'javascript:alert(1)',
            '/post/1\n'
        ])
            expect(isSafeResumePath(p)).toBe(false)
        rememberResumeFrom('//evil.example/x')
        expect(takeResumePath()).toBeNull()
        // 저장소가 조작돼도 꺼낼 때 다시 거른다
        rememberResumePath('/\\evil.example')
        expect(takeResumePath()).toBeNull()
        expect(isSafeResumePath('/send-invitation/2')).toBe(true)
    })

    it('15분이 지나면 버린다', () => {
        rememberResumeFrom('/meeting', '', 1_000)
        expect(takeResumePath(1_000 + 15 * 60 * 1000 + 1)).toBeNull()
    })
})
