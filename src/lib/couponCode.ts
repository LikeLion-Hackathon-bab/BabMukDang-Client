import { apiErrorOf } from '@/lib/serverCopy'

// 쿠폰 사용 코드·가맹점 승인 오류(Spring CouponErrorCode) → 화면 문구
const COUPON_CODE_COPY: Record<string, string> = {
    COUPON_NOT_FOUND: '이미 없어진 쿠폰이에요.',
    COUPON_ALREADY_USED: '이미 사용한 쿠폰이에요.',
    COUPON_EXPIRED: '사용 기간이 지난 쿠폰이에요.',
    COUPON_NOT_STARTED: '아직 사용 기간이 아니에요.',
    COUPON_OUTSIDE_HOURS: '지금은 쓸 수 없는 시간이에요.',
    COUPON_CODE_ISSUE_BUSY:
        '사용 코드를 만들지 못했어요. 잠시 후 다시 시도해 주세요.',
    NOT_MERCHANT_STAFF: '가맹점 직원만 쓸 수 있어요.',
    COUPON_CODE_NOT_FOUND: '코드를 찾을 수 없어요. 숫자를 다시 확인해 주세요.',
    COUPON_CODE_EXPIRED:
        '코드 시간이 지났어요. 손님에게 새 코드를 받아 주세요.',
    COUPON_CODE_CANCELLED:
        '손님이 취소했거나 다시 받은 코드예요. 새 코드를 받아 주세요.',
    COUPON_CODE_ALREADY_APPROVED: '이미 승인한 코드예요.',
    MIN_ORDER_NOT_CONFIRMED: '최소 주문 금액을 확인하고 체크해 주세요.',
    COUPON_OWN_COUPON:
        '내 쿠폰은 직접 승인할 수 없어요. 다른 직원에게 부탁해 주세요.',
    COUPON_TOO_MANY_CODE_ATTEMPTS:
        '없는 코드를 여러 번 넣었어요. 1분 뒤에 다시 해 주세요.'
}

export const couponCodeErrorMessage = (error: unknown, fallback: string) => {
    const { code } = apiErrorOf(error)
    return (code && COUPON_CODE_COPY[code]) || fallback
}

// 다시 시도해도 안 되는 오류(쿠폰 목록을 새로 받아야 하는 경우)
export const isFinalCouponError = (error: unknown) => {
    const { code } = apiErrorOf(error)
    return (
        code === 'COUPON_NOT_FOUND' ||
        code === 'COUPON_ALREADY_USED' ||
        code === 'COUPON_EXPIRED'
    )
}

// 남은 초 → '1:05'
export const formatCountdown = (seconds: number) => {
    const s = Math.max(0, Math.floor(seconds))
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

// '14:00:00' → '오후 2:00'
const ampm = (hms: string) => {
    const [h, m] = hms.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) return hms
    const h12 = h % 12 === 0 ? 12 : h % 12
    return `${h >= 12 ? '오후' : '오전'} ${h12}:${String(m).padStart(2, '0')}`
}

// 쿠폰 사용 조건 줄들(비어 있으면 빈 배열)
export const couponConditionLines = (c: {
    validFrom?: string | null
    usableFrom?: string | null
    usableUntil?: string | null
    minOrderAmount?: number | null
}) => {
    const lines: string[] = []
    if (c.validFrom) {
        const [, m, d] = c.validFrom.split('-').map(Number)
        lines.push(`사용 시작: ${m}월 ${d}일부터`)
    }
    if (c.usableFrom && c.usableUntil)
        lines.push(`사용 시간: ${ampm(c.usableFrom)} ~ ${ampm(c.usableUntil)}`)
    if (c.minOrderAmount)
        lines.push(
            `최소 주문: ${c.minOrderAmount.toLocaleString('ko-KR')}원 이상`
        )
    return lines
}
