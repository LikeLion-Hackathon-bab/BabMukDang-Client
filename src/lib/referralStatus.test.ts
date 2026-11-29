import { describe, expect, it } from 'vitest'
import {
    invitedStatusLabel,
    inviteeStatusLabel,
    kstMonthDay,
    redeemMessageFor,
    REDEEM_INELIGIBLE_MESSAGE,
    REDEEM_NEUTRAL_MESSAGE,
    REDEEM_SUCCESS_MESSAGE
} from './referralStatus'

describe('추천 현황 문구', () => {
    it('서버 시각을 한국 날짜로 읽는다', () => {
        expect(kstMonthDay('2026-12-29T23:30:00')).toBe('12월 29일')
        expect(kstMonthDay(null)).toBe('')
    })

    it('친구 상태마다 다른 문구', () => {
        const base = {
            qualifyDeadline: '2026-12-29T10:00:00',
            inviterRewarded: true
        }
        expect(inviteeStatusLabel({ ...base, status: 'PENDING' })).toBe(
            '첫 밥 인증 기다리는 중 · 12월 29일까지'
        )
        expect(inviteeStatusLabel({ ...base, status: 'QUALIFIED' })).toBe(
            '쿠폰 준비 중'
        )
        expect(inviteeStatusLabel({ ...base, status: 'INELIGIBLE' })).toBe(
            '친구가 됐어요 · 보상 대상 아님'
        )
        expect(inviteeStatusLabel({ ...base, status: 'REWARDED' })).toBe(
            '쿠폰 받음'
        )
        // 예전 규칙으로 끝난 건(초대한 사람 쿠폰 없음)에 한도 문구를 붙이지 않는다(리뷰 C1)
        expect(
            inviteeStatusLabel({
                ...base,
                status: 'REWARDED',
                inviterRewarded: false
            })
        ).toBe('친구가 쿠폰 받음')
        expect(
            inviteeStatusLabel(
                { ...base, status: 'REWARDED', inviterRewarded: false },
                true
            )
        ).toBe('친구만 쿠폰 받음 · 초대 보상 한도를 다 썼어요')
        expect(inviteeStatusLabel({ ...base, status: null })).toBe(
            '친구가 됐어요'
        )
        expect(inviteeStatusLabel({ ...base, status: 'EXPIRED' })).toBe(
            '기간이 지나 보상 없음'
        )
    })

    it('가입한 사람에게는 기한과 함께 안내한다', () => {
        expect(
            invitedStatusLabel({
                inviterName: '민수',
                status: 'PENDING',
                qualifyDeadline: '2026-12-29T10:00:00'
            })
        ).toBe(
            '민수님의 초대로 가입했어요. 12월 29일까지 첫 밥 인증을 하면 두 분 모두 쿠폰을 받아요.'
        )
    })

    it('보상 대상이 아닌 등록은 친구가 된 것만 알린다', () => {
        expect(
            invitedStatusLabel({
                inviterName: '민준',
                status: 'INELIGIBLE',
                qualifyDeadline: null
            })
        ).toBe(
            '민준님과 친구가 됐어요. 초대 보상은 새로 가입한 분이 처음 등록할 때만 드려요.'
        )
    })
})

describe('redeemMessageFor', () => {
    it('보상 대기면 쿠폰을 약속한다', () => {
        expect(redeemMessageFor('PENDING')).toBe(REDEEM_SUCCESS_MESSAGE)
    })
    it('보상 대상이 아니면 쿠폰 약속 없이 친구가 됐다고만 한다', () => {
        expect(redeemMessageFor('INELIGIBLE')).toBe(REDEEM_INELIGIBLE_MESSAGE)
        expect(REDEEM_INELIGIBLE_MESSAGE).not.toContain('쿠폰을 받아요')
    })
    it('상태를 모르면 등록만 알린다', () => {
        expect(redeemMessageFor(undefined)).toBe(REDEEM_NEUTRAL_MESSAGE)
        expect(redeemMessageFor(null)).toBe(REDEEM_NEUTRAL_MESSAGE)
    })
})
