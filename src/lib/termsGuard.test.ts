import { describe, expect, it } from 'vitest'
import {
    formatAgreementDate,
    isTermsOpenPath,
    marketingResultNotice,
    shouldSendToTerms
} from './termsGuard'

const marketing = (agreed: boolean) => ({
    type: 'MARKETING' as const,
    title: '광고성 정보 수신 동의',
    required: false,
    currentVersion: '2026-11-29',
    agreed,
    agreedVersion: agreed ? '2026-11-29' : null,
    changedAt: '2026-11-29T21:30:00.123'
})

describe('필수 약관 미동의 회원 막기', () => {
    it('미동의 회원이 홈·가입 화면에 오면 약관 화면으로 보낸다', () => {
        for (const path of ['/', '/profile', '/onboarding', '/prefer-menu'])
            expect(shouldSendToTerms(false, path)).toBe(true)
    })
    it('로그인·약관 화면에서는 보내지 않는다', () => {
        for (const path of [
            '/login',
            '/onboarding/terms',
            '/onboarding/terms/',
            '/terms',
            '/terms/SERVICE'
        ]) {
            expect(isTermsOpenPath(path)).toBe(true)
            expect(shouldSendToTerms(false, path)).toBe(false)
        }
        expect(isTermsOpenPath('/termsx')).toBe(false)
    })
    it('모르거나 동의한 회원은 보내지 않는다', () => {
        expect(shouldSendToTerms(undefined, '/')).toBe(false)
        expect(shouldSendToTerms(true, '/')).toBe(false)
    })
})

describe('광고성 정보 수신 결과 안내', () => {
    it('날짜와 결과를 알린다', () => {
        expect(formatAgreementDate('2026-01-05T09:00:00')).toBe(
            '2026년 1월 5일'
        )
        expect(marketingResultNotice(marketing(true))).toBe(
            '2026년 11월 29일 광고성 정보 수신에 동의했어요.'
        )
        expect(marketingResultNotice(marketing(false))).toBe(
            '2026년 11월 29일 광고성 정보 수신 동의를 철회했어요.'
        )
        expect(marketingResultNotice(undefined)).toBeNull()
    })
})
