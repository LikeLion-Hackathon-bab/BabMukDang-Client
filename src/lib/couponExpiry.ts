import { kstParts } from './serverTime'

// 쿠폰 사용 기한(expiresAt, yyyy-mm-dd)은 그날 하루 끝까지 쓸 수 있다(Spring MemberCoupon.isExpired: 기한 < 오늘).
// 오늘은 브라우저 시간대와 상관없이 한국 날짜로 본다.
export function isCouponExpired(expiresAt: string, now: Date = new Date()) {
    const { year, month, day } = kstParts(now)
    const today = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    return expiresAt < today
}
