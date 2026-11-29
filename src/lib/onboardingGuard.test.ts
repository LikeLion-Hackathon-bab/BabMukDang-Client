import { describe, expect, it } from 'vitest'
import {
    hasOnboarded,
    isRegisterPath,
    shouldSendToOnboarding
} from './onboardingGuard'

const empty = { likes: [], dislikes: [], allergies: [] }

describe('가입을 마치지 않은 회원 막기', () => {
    it('가입 저장 기록이 있으면 마친 회원이다', () => {
        expect(hasOnboarded({ onboardedAt: '2026-11-29T10:00:00' })).toBe(true)
    })
    it('기록도 취향도 없으면 마치지 않은 회원이다', () => {
        expect(hasOnboarded({ onboardedAt: null as never }, empty)).toBe(false)
        expect(hasOnboarded(null, empty)).toBe(false)
    })
    it('기록 없이 취향만 있는 회원은 마친 것으로 본다', () => {
        expect(
            hasOnboarded(
                { onboardedAt: null as never },
                { ...empty, likes: [{ code: '90010001', label: '한식' }] }
            )
        ).toBe(true)
    })
    it('마치지 않은 회원이 홈·매칭·내 밥그릇에 오면 가입 화면으로 보낸다', () => {
        for (const path of ['/', '/matching', '/profile', '/post/3'])
            expect(shouldSendToOnboarding(false, path)).toBe(true)
    })
    it('로그인·가입 화면에서는 보내지 않는다', () => {
        for (const path of [
            '/login',
            '/invite',
            '/onboarding',
            '/prefer-menu',
            '/allergic-menu',
            '/finish-register',
            '/onboarding/',
            '/onboarding/terms',
            '/terms',
            '/terms/SERVICE'
        ]) {
            expect(isRegisterPath(path)).toBe(true)
            expect(shouldSendToOnboarding(false, path)).toBe(false)
        }
    })
    it('아직 모르거나 마친 회원은 보내지 않는다', () => {
        expect(shouldSendToOnboarding(undefined, '/')).toBe(false)
        expect(shouldSendToOnboarding(true, '/')).toBe(false)
    })
})
