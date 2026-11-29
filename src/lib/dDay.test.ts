import { describe, expect, it } from 'vitest'
import { dDayLabel } from '@/components/features/onboarding/roomText'

// 완료 화면 카드의 남은 날(시안 1983:7358 'D-3'). 오늘은 한국 날짜 기준
describe('dDayLabel', () => {
    // 2026-11-29 23:30 KST = 14:30 UTC
    const now = new Date('2026-11-29T14:30:00Z')
    it('초대 날짜·공고 시각 모두 읽는다', () => {
        expect(dDayLabel('2026-12-02', now)).toBe('D-3')
        expect(dDayLabel('26. 12. 02', now)).toBe('D-3')
        expect(dDayLabel('2026-12-02T13:00', now)).toBe('D-3')
    })
    it('오늘은 D-Day, 지난 날·모르는 형식은 표시 안 함', () => {
        expect(dDayLabel('2026-11-29', now)).toBe('D-Day')
        expect(dDayLabel('2026-11-28', now)).toBeUndefined()
        expect(dDayLabel('미정', now)).toBeUndefined()
        expect(dDayLabel(undefined, now)).toBeUndefined()
    })
    it('UTC 날짜가 아직 전날이어도 한국 날짜로 센다', () => {
        // 2026-11-30 00:30 KST = 2026-11-29 15:30 UTC
        expect(dDayLabel('2026-11-30', new Date('2026-11-29T15:30:00Z'))).toBe(
            'D-Day'
        )
    })
    it('오프셋이 붙은 시각은 한국 날짜로 센다', () => {
        // 2026-12-01 15:30 UTC = 2026-12-02 00:30 KST
        expect(dDayLabel('2026-12-01T15:30:00Z', now)).toBe('D-3')
        expect(dDayLabel('2026-12-02T00:30:00+09:00', now)).toBe('D-3')
    })
    it('해를 넘겨도 센다', () => {
        expect(dDayLabel('2027-01-02', now)).toBe('D-34')
    })
})
