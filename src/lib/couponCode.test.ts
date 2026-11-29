import { describe, expect, it } from 'vitest'
import { AxiosError, AxiosHeaders } from 'axios'
import {
    couponCodeErrorMessage,
    couponConditionLines,
    formatCountdown,
    isFinalCouponError
} from './couponCode'

const err = (status: number, code: string) =>
    new AxiosError('x', 'ERR', undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code, message: '서버 문장' }
    })

describe('쿠폰 사용 코드', () => {
    it('오류 코드를 화면 문구로 바꾸고 모르는 코드는 기본 문구', () => {
        expect(
            couponCodeErrorMessage(err(409, 'COUPON_CODE_EXPIRED'), 'x')
        ).toBe('코드 시간이 지났어요. 손님에게 새 코드를 받아 주세요.')
        expect(couponCodeErrorMessage(err(500, 'HTTP_500'), '기본')).toBe(
            '기본'
        )
        expect(couponCodeErrorMessage(new Error('net'), '기본')).toBe('기본')
        expect(couponCodeErrorMessage(err(403, 'COUPON_OWN_COUPON'), 'x')).toBe(
            '내 쿠폰은 직접 승인할 수 없어요. 다른 직원에게 부탁해 주세요.'
        )
        expect(
            couponCodeErrorMessage(
                err(429, 'COUPON_TOO_MANY_CODE_ATTEMPTS'),
                'x'
            )
        ).toBe('없는 코드를 여러 번 넣었어요. 1분 뒤에 다시 해 주세요.')
    })

    it('다시 해도 안 되는 오류만 목록을 새로 받는다', () => {
        expect(isFinalCouponError(err(409, 'COUPON_ALREADY_USED'))).toBe(true)
        expect(isFinalCouponError(err(409, 'COUPON_OUTSIDE_HOURS'))).toBe(false)
    })

    it('남은 시간과 사용 조건', () => {
        expect(formatCountdown(120)).toBe('2:00')
        expect(formatCountdown(65)).toBe('1:05')
        expect(formatCountdown(-3)).toBe('0:00')
        expect(
            couponConditionLines({
                validFrom: '2026-12-01',
                usableFrom: '14:00:00',
                usableUntil: '17:30:00',
                minOrderAmount: 12000
            })
        ).toEqual([
            '사용 시작: 12월 1일부터',
            '사용 시간: 오후 2:00 ~ 오후 5:30',
            '최소 주문: 12,000원 이상'
        ])
        expect(couponConditionLines({})).toEqual([])
    })
})
