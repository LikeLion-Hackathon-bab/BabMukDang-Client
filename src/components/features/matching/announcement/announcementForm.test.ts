import { describe, expect, it } from 'vitest'
import { parseServerTime } from '@/lib/serverTime'
import { announcementFormProblem } from './announcementForm'

const at = (kst: string) => parseServerTime(kst).getTime()
const form = (meetingAt: string) => ({
    message: '같이 밥 먹어요',
    location: '정문',
    targetCount: 2,
    meetingAt
})

describe('announcementFormProblem 시간 분기(리뷰 R2·R3·R6, N-B2)', () => {
    const now = at('2026-11-28T14:07:00')
    it('지금부터 40분 뒤 이후면 통과', () => {
        expect(announcementFormProblem(form('2026-11-28T14:50'), now)).toBe('')
        expect(announcementFormProblem(form('2026-11-29T12:00'), now)).toBe('')
    })
    it('지난 시각(같은 분 포함)이면 다시 고르게 한다', () => {
        expect(announcementFormProblem(form('2026-11-28T14:05'), now)).toBe(
            '이미 지난 시간이에요. 다시 골라 주세요.'
        )
        expect(announcementFormProblem(form('2026-11-28T14:07'), now)).toBe(
            '이미 지난 시간이에요. 다시 골라 주세요.'
        )
    })
    it('40분이 안 남았으면 모집할 시간이 없다고 알린다', () => {
        expect(announcementFormProblem(form('2026-11-28T14:45'), now)).toBe(
            '만날 시간은 지금부터 40분 뒤부터 고를 수 있어요.'
        )
    })
    it('누르는 순간 시각으로 다시 보면 화면 시각에서 통과한 값도 막힌다', () => {
        const data = form('2026-11-28T14:50')
        expect(announcementFormProblem(data, at('2026-11-28T14:09:55'))).toBe(
            ''
        )
        expect(announcementFormProblem(data, at('2026-11-28T14:10:20'))).toBe(
            '만날 시간은 지금부터 40분 뒤부터 고를 수 있어요.'
        )
    })
    it('값이 비었으면 고르라고 한다', () => {
        expect(announcementFormProblem(form(''), now)).toBe(
            '만날 시간을 골라 주세요.'
        )
    })
    it('밤 늦게도 내일 시각이면 올릴 수 있다(N-B3)', () => {
        const late = at('2026-11-28T23:56:00')
        expect(announcementFormProblem(form('2026-11-29T00:40'), late)).toBe('')
    })
    it('메시지 문제가 시간보다 먼저', () => {
        expect(
            announcementFormProblem(
                { ...form('2026-11-28T14:05'), message: ' ' },
                now
            )
        ).toBe('친구들에게 전할 메시지를 적어 주세요.')
    })
})
