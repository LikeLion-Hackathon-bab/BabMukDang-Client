import { describe, expect, it } from 'vitest'
import {
    USED_INVITE_LINK_COPY,
    isDefinitiveReferralError,
    referralErrorMessage,
    signupReferralErrorMessage
} from './referralError'

describe('초대 코드 등록 실패 문구(CE-03)', () => {
    it('한 번 등록한 사람(409 ALREADY_REDEEMED)을 "이미 사용된 코드"로 안내하지 않는다', () => {
        expect(referralErrorMessage(409, 'REFERRAL_ALREADY_REDEEMED')).toBe(
            '초대 코드는 한 번만 등록할 수 있어요.'
        )
        expect(referralErrorMessage(409, 'REFERRAL_CODE_ALREADY_USED')).toBe(
            '이미 사용된 초대 코드예요.'
        )
    })

    it('400 오류는 서버 합니다체 문구 대신 화면 문구를 쓴다', () => {
        expect(referralErrorMessage(400, 'REFERRAL_CODE_EXPIRED')).toBe(
            '기간이 지난 초대 코드예요. 친구에게 새 코드를 받아 주세요.'
        )
        expect(referralErrorMessage(400, 'SELF_REFERRAL_NOT_ALLOWED')).toBe(
            '내 초대 코드는 등록할 수 없어요.'
        )
        expect(referralErrorMessage(400, 'REQUEST_001')).toBe(
            '초대 코드를 다시 확인해 주세요.'
        )
    })

    it('모르는 code는 상태 코드로 고르고, 그 밖은 기본 문구', () => {
        expect(referralErrorMessage(404)).toBe('유효하지 않은 초대 코드예요.')
        expect(referralErrorMessage(400, 'SOMETHING_NEW')).toBe(
            '초대 코드를 다시 확인해 주세요.'
        )
        expect(referralErrorMessage(500, 'GLOBAL_500')).toBe(
            '초대 코드를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
        expect(referralErrorMessage()).toBe(
            '초대 코드를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
    })
})

// E-03: 초대 코드는 한 명만 쓴다. 같은 링크로 두 번째 친구가 가입하면 가입은 되고 다음 할 일을 안내한다
describe('가입 뒤 링크 코드 자동 등록 실패 문구', () => {
    it('이미 쓰인 링크면 가입은 됐다고 말하고 새 링크를 받으라고 안내한다', () => {
        expect(
            signupReferralErrorMessage(409, 'REFERRAL_CODE_ALREADY_USED')
        ).toBe(USED_INVITE_LINK_COPY)
        expect(signupReferralErrorMessage(409)).toBe(USED_INVITE_LINK_COPY)
        expect(USED_INVITE_LINK_COPY).toContain('가입은 그대로 됐어요')
    })
    it('다른 실패는 기존 문구', () => {
        expect(signupReferralErrorMessage(400, 'REFERRAL_CODE_EXPIRED')).toBe(
            '기간이 지난 초대 코드예요. 친구에게 새 코드를 받아 주세요.'
        )
        expect(
            signupReferralErrorMessage(409, 'REFERRAL_ALREADY_REDEEMED')
        ).toBe('초대 코드는 한 번만 등록할 수 있어요.')
    })
})

describe('받아 둔 초대 코드를 지울지', () => {
    it('서버가 코드를 보고 거절했을 때(4xx)만 지운다', () => {
        expect(isDefinitiveReferralError({ response: { status: 409 } })).toBe(
            true
        )
        expect(isDefinitiveReferralError({ response: { status: 404 } })).toBe(
            true
        )
        expect(isDefinitiveReferralError({ response: { status: 503 } })).toBe(
            false
        )
        expect(isDefinitiveReferralError(new Error('Network Error'))).toBe(
            false
        )
        expect(isDefinitiveReferralError(null)).toBe(false)
    })
})
