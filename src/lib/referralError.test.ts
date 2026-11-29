import { describe, expect, it } from 'vitest'
import { referralErrorMessage } from './referralError'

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

    it('보상만 노린 등록(오래된 회원·서로 등록·재가입)을 막은 이유를 알려 준다', () => {
        expect(referralErrorMessage(400, 'REFERRAL_NOT_NEW_MEMBER')).toBe(
            '초대 코드는 가입하고 7일 안에만 등록할 수 있어요.'
        )
        expect(referralErrorMessage(400, 'REFERRAL_MUTUAL')).toBe(
            '서로의 초대 코드는 등록할 수 없어요.'
        )
        expect(referralErrorMessage(409, 'REFERRAL_REJOINED_ACCOUNT')).toBe(
            '이 카카오 계정은 이미 초대 코드를 등록한 적이 있어요.'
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
