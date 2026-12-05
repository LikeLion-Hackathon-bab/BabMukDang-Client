import { describe, expect, it } from 'vitest'
import {
    marketingNotice,
    marketingStateLabel,
    normalizeTime,
    quietRangeLabel,
    timeLabel
} from './notificationSettings'

describe('알림 설정 도우미', () => {
    it('시간 형식을 맞춘다', () => {
        expect(normalizeTime('22:00')).toBe('22:00')
        expect(normalizeTime('07:05:00')).toBe('07:05')
        expect(normalizeTime('24:00')).toBeNull()
        expect(normalizeTime('')).toBeNull()
        expect(normalizeTime('9:00')).toBeNull()
    })

    it('오전·오후로 읽기 쉽게 보여 준다', () => {
        expect(timeLabel('00:00')).toBe('오전 12:00')
        expect(timeLabel('08:30')).toBe('오전 8:30')
        expect(timeLabel('12:00')).toBe('오후 12:00')
        expect(timeLabel('22:05')).toBe('오후 10:05')
    })

    it('자정을 넘는 구간은 다음 날이라고 쓴다', () => {
        expect(quietRangeLabel('22:00', '08:00')).toBe(
            '오후 10:00부터 다음 날 오전 8:00까지'
        )
        expect(quietRangeLabel('13:00', '14:30')).toBe(
            '오후 1:00부터 오후 2:30까지'
        )
    })

    it('광고 동의 결과 안내에 보낸 곳·날짜·결과가 들어간다', () => {
        expect(marketingNotice(true, '2026-11-29T21:30:00')).toBe(
            '밥먹댕 광고성 알림 수신을 2026년 11월 29일 동의했어요.'
        )
        expect(marketingNotice(false, '2026-01-05T08:00:00')).toBe(
            '밥먹댕 광고성 알림 수신을 2026년 1월 5일 철회했어요.'
        )
        expect(marketingNotice(true, '2026-11-29T15:30:00Z')).toBe(
            '밥먹댕 광고성 알림 수신을 2026년 11월 30일 동의했어요.'
        )
        expect(marketingNotice(false, null)).toBe(
            '밥먹댕 광고성 알림 수신을 철회했어요.'
        )
    })

    it('스위치 아래 상태 줄은 동의하지 않은 상태를 철회라고 쓰지 않는다(A-01)', () => {
        expect(marketingStateLabel(true, '2026-11-29T21:30:00')).toBe(
            '밥먹댕 광고성 알림 수신을 2026년 11월 29일 동의했어요.'
        )
        expect(marketingStateLabel(false, '2026-12-05T10:00:00')).toBe(
            '밥먹댕 광고성 알림 수신: 동의하지 않음 (2026년 12월 5일 기준)'
        )
        expect(marketingStateLabel(false, null)).toBe(
            '밥먹댕 광고성 알림 수신: 동의하지 않음'
        )
    })
})
