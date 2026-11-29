import { describe, expect, it, vi } from 'vitest'
import { startKakaoLogin } from './kakaoLogin'

describe('카카오 로그인으로 넘어가기 전 정리', () => {
    it('푸시 해제 → 저장된 로그인 정보 지우기 → 이동 순서로 한다', async () => {
        const calls: string[] = []
        await startKakaoLogin('https://api.test/oauth2/authorization/kakao', {
            unregisterPush: async () => {
                calls.push('push')
            },
            clearSession: () => calls.push('clear'),
            go: url => calls.push('go ' + url)
        })
        expect(calls).toEqual([
            'push',
            'clear',
            'go https://api.test/oauth2/authorization/kakao'
        ])
    })

    it('푸시 해제가 실패해도 정보를 지우고 이동한다', async () => {
        const clearSession = vi.fn()
        const go = vi.fn()
        await startKakaoLogin('/oauth2/authorization/kakao', {
            unregisterPush: () => Promise.reject(new Error('offline')),
            clearSession,
            go
        })
        expect(clearSession).toHaveBeenCalledTimes(1)
        expect(go).toHaveBeenCalledWith('/oauth2/authorization/kakao')
    })
})
