import { describe, expect, it, vi } from 'vitest'

vi.mock('@/apis/client', () => ({
    client: { post: vi.fn() },
    refreshTokens: vi.fn()
}))

import {
    DEMO_ACCOUNTS,
    demoLoginErrorMessage,
    socialLoginErrorMessage
} from '@/apis/auth'

describe('시연 로그인·소셜 로그인 실패 문구', () => {
    it('시연 계정은 실제 이름 5명', () => {
        expect(DEMO_ACCOUNTS.map(a => a.name)).toEqual([
            '김민준',
            '최서연',
            '박지윤',
            '강태민',
            '이소율'
        ])
        expect(DEMO_ACCOUNTS.map(a => a.account)).toEqual([1, 2, 3, 4, 5])
    })

    it('서버 상태 코드별 안내', () => {
        expect(demoLoginErrorMessage(403)).toContain('시연 코드')
        expect(demoLoginErrorMessage(429)).toContain('1분')
        expect(demoLoginErrorMessage(404)).toContain('쓸 수 없어요')
        expect(demoLoginErrorMessage(undefined)).toContain('잠시 후')
    })

    it('Spring N4 리다이렉트 쿼리를 읽는다', () => {
        expect(socialLoginErrorMessage('')).toBeNull()
        expect(
            socialLoginErrorMessage(
                '?error=social_login_failed&reason=access_denied'
            )
        ).toBe('카카오 로그인을 취소했어요.')
        expect(socialLoginErrorMessage('?error=social_login_failed')).toContain(
            '실패'
        )
        expect(socialLoginErrorMessage('?error=other')).toBeNull()
    })
})
