import { describe, expect, it } from 'vitest'
import {
    hasOnboarded,
    isAlreadyOnboardedError,
    isRegisterPath,
    shouldLeaveSignup,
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

describe('가입을 마친 회원은 가입 단계에 다시 들어오지 않는다(A-03)', () => {
    const on = { loggedIn: true, allRequiredAgreed: true }
    it('가입 입력 화면과 로그인 화면에서 홈으로 보낸다', () => {
        for (const path of [
            '/login',
            '/onboarding',
            '/onboarding/',
            '/prefer-menu',
            '/allergic-menu',
            '/onboarding/terms'
        ])
            expect(shouldLeaveSignup(true, path, on)).toBe(true)
    })
    it('가입 완료 화면·초대 링크·약관 보기·다른 화면은 그대로 둔다', () => {
        for (const path of [
            '/finish-register',
            '/invite',
            '/terms',
            '/terms/SERVICE',
            '/',
            '/matching'
        ])
            expect(shouldLeaveSignup(true, path, on)).toBe(false)
    })
    it('약관이 바뀐 회원(필수 미동의)이나 아직 모를 때는 약관 동의 화면에 둔다', () => {
        expect(
            shouldLeaveSignup(true, '/onboarding/terms', {
                loggedIn: true,
                allRequiredAgreed: false
            })
        ).toBe(false)
        expect(
            shouldLeaveSignup(true, '/onboarding/terms', {
                loggedIn: true,
                allRequiredAgreed: undefined
            })
        ).toBe(false)
    })
    it('가입 전이거나 모르거나 로그아웃 상태면 보내지 않는다', () => {
        expect(shouldLeaveSignup(false, '/onboarding', on)).toBe(false)
        expect(shouldLeaveSignup(undefined, '/onboarding', on)).toBe(false)
        expect(
            shouldLeaveSignup(true, '/login', { ...on, loggedIn: false })
        ).toBe(false)
    })
    it('시연 빌드는 시연 계정을 바꾸려고 로그인 화면을 연다', () => {
        expect(
            shouldLeaveSignup(true, '/login', { ...on, demoLogin: true })
        ).toBe(false)
        expect(
            shouldLeaveSignup(true, '/onboarding', { ...on, demoLogin: true })
        ).toBe(true)
    })
    it('서버가 409 ONBOARDING_ALREADY_DONE 으로 막으면 이미 가입한 것으로 본다', () => {
        expect(
            isAlreadyOnboardedError({
                response: {
                    status: 409,
                    data: { code: 'ONBOARDING_ALREADY_DONE' }
                }
            })
        ).toBe(true)
        // 다른 이유의 409 는 가입 완료로 보지 않는다
        expect(isAlreadyOnboardedError({ response: { status: 409 } })).toBe(
            false
        )
        expect(
            isAlreadyOnboardedError({
                response: { status: 409, data: { code: 'HTTP_409' } }
            })
        ).toBe(false)
        expect(isAlreadyOnboardedError({ response: { status: 500 } })).toBe(
            false
        )
        expect(isAlreadyOnboardedError(null)).toBe(false)
    })
})
