import { describe, expect, it } from 'vitest'
import { referralErrorMessage } from '@/apis/referral'

// CE-03: 서버 문구를 그대로 보이지 않고 code 로 나눈다
describe('referralErrorMessage', () => {
    it('내가 이미 코드를 등록한 409 는 "이미 사용된 코드"가 아니다', () => {
        expect(referralErrorMessage(409, 'REFERRAL_ALREADY_REDEEMED')).toBe(
            '초대 코드는 한 번만 등록할 수 있어요.'
        )
        expect(referralErrorMessage(409, 'REFERRAL_CODE_ALREADY_USED')).toBe(
            '이미 사용된 초대 코드예요.'
        )
    })

    it('400 은 code 별 해요체 문구, 모르는 code 는 다시 확인 안내', () => {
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

    it('code 가 없으면 상태로 나누고, 그 밖은 다시 시도 안내', () => {
        expect(referralErrorMessage(404)).toBe('유효하지 않은 초대 코드예요.')
        expect(referralErrorMessage(500)).toBe(
            '초대 코드를 등록하지 못했어요. 다시 시도해 주세요.'
        )
        expect(referralErrorMessage()).toBe(
            '초대 코드를 등록하지 못했어요. 다시 시도해 주세요.'
        )
    })
})
