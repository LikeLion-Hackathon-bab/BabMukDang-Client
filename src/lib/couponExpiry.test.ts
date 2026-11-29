import { describe, expect, it } from 'vitest'
import { isCouponExpired } from './couponExpiry'

describe('쿠폰 사용 기한은 한국 날짜로 그날 끝까지(BUG-G5-03)', () => {
    it('기한이 오늘이면 아직 쓸 수 있다', () => {
        expect(
            isCouponExpired('2026-11-29', new Date('2026-11-29T23:59:59+09:00'))
        ).toBe(false)
    })
    it('기한 다음 날 0시부터 만료', () => {
        expect(
            isCouponExpired('2026-11-29', new Date('2026-11-30T00:00:00+09:00'))
        ).toBe(true)
    })
    it('UTC 로는 전날이어도 한국 날짜로 판단한다', () => {
        // 2026-11-29T15:30Z = 한국 11월 30일 00:30
        expect(
            isCouponExpired('2026-11-29', new Date('2026-11-29T15:30:00Z'))
        ).toBe(true)
    })
})
