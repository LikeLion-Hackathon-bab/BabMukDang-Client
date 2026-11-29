import { describe, expect, it } from 'vitest'
import { meetingStep } from '@/components/features/meeting/meetingStep'

// F67: 내 밥약 헤더 진행 막대
describe('meetingStep', () => {
    // 2026-12-03 10:00 KST
    const now = new Date('2026-12-03T01:00:00Z')
    it('확정된 밥약은 약속 잡기', () => {
        expect(
            meetingStep({ isCompleted: false, time: '12월 5일 13:00' }, now)
        ).toBe(2)
    })
    it('약속 날(한국 날짜)이면 만남', () => {
        expect(
            meetingStep({ isCompleted: false, time: '12월 3일 13:00' }, now)
        ).toBe(3)
        // UTC 로는 12월 2일 16:00 이지만 한국은 12월 3일 01:00
        expect(
            meetingStep(
                { isCompleted: false, time: '12월 3일 13:00' },
                new Date('2026-12-02T16:00:00Z')
            )
        ).toBe(3)
    })
    it('약속 시각이 지나면 식사 완료', () => {
        expect(
            meetingStep({ isCompleted: true, time: '12월 3일 09:00' }, now)
        ).toBe(4)
    })
    it('서버 ISO 시각(KST 벽시계)도 약속 날을 알아본다', () => {
        expect(
            meetingStep({ isCompleted: false, time: '2026-12-03T13:00' }, now)
        ).toBe(3)
        expect(
            meetingStep(
                { isCompleted: false, time: '2026-12-05T13:00:00' },
                now
            )
        ).toBe(2)
        // 한국 12월 3일 00:30 약속, 지금은 한국 12월 3일 01:00(UTC 12월 2일)
        expect(
            meetingStep(
                { isCompleted: false, time: '2026-12-03T00:30' },
                new Date('2026-12-02T16:00:00Z')
            )
        ).toBe(3)
    })
    it('ISO 는 연도까지 비교한다', () => {
        expect(
            meetingStep({ isCompleted: false, time: '2027-12-03T13:00' }, now)
        ).toBe(2)
    })
    it('시각 형식을 모르면 약속 잡기', () => {
        expect(meetingStep({ isCompleted: false, time: '' }, now)).toBe(2)
    })
})
