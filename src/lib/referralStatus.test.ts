import { describe, expect, it } from 'vitest'
import {
    invitedStatusLabel,
    inviteeStatusLabel,
    kstMonthDay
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
        expect(inviteeStatusLabel({ ...base, status: 'REWARDED' })).toBe(
            '쿠폰 받음'
        )
        expect(
            inviteeStatusLabel({
                ...base,
                status: 'REWARDED',
                inviterRewarded: false
            })
        ).toContain('친구만 쿠폰 받음')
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
})
