import { describe, expect, it } from 'vitest'

import type { MeetingResponse } from '@/apis/meeting'
import { meetingSections, needsAttendance } from './meetingGroups'

const m = (
    id: number,
    over: Partial<MeetingResponse> = {}
): MeetingResponse => ({
    id,
    participants: [],
    location: '역삼역',
    time: '12월 4일 12:00',
    restaurant: '국밥 식당',
    isCompleted: false,
    restaurantType: '',
    type: 'ANNOUNCEMENT',
    completion: 'UPCOMING',
    myAttendance: null,
    canConfirmAttendance: false,
    ...over
})

const pendingMine = (id: number) =>
    m(id, {
        isCompleted: true,
        completion: 'COMPLETION_PENDING',
        canConfirmAttendance: true
    })

// 참석 확인이 필요한 밥약 묶음(D-02)
describe('needsAttendance', () => {
    it('기간 안이고 아직 안 남겼으면 true', () => {
        expect(needsAttendance(pendingMine(1))).toBe(true)
    })
    it('이미 남겼거나 기간이 지났거나 취소되면 false', () => {
        expect(
            needsAttendance({ ...pendingMine(1), myAttendance: 'ABSENT' })
        ).toBe(false)
        expect(
            needsAttendance({ ...pendingMine(1), canConfirmAttendance: false })
        ).toBe(false)
        expect(
            needsAttendance({ ...pendingMine(1), status: 'CANCELLED' })
        ).toBe(false)
    })
    it('다른 사람 확인으로 완료됐어도 내가 안 남겼으면 true', () => {
        const done: MeetingResponse = {
            ...pendingMine(1),
            completion: 'COMPLETED'
        }
        expect(needsAttendance(done)).toBe(true)
    })
    it('옛 서버(값 없음)는 false', () => {
        expect(needsAttendance({ myAttendance: undefined })).toBe(false)
    })
})

describe('meetingSections', () => {
    // 서버 순서: 시각 내림차순
    const list = [
        m(9),
        m(8),
        pendingMine(7),
        pendingMine(6),
        m(5, {
            isCompleted: true,
            completion: 'COMPLETED',
            myAttendance: 'ATTENDED'
        })
    ]

    it('예정 탭: 확인할 밥약을 먼저 만난 순으로 묶고, 아래에 가까운 예정 밥약부터(C-QA4)', () => {
        const s = meetingSections(list, 'recent')
        expect(s.pending.map(x => x.id)).toEqual([6, 7])
        expect(s.list.map(x => x.id)).toEqual([8, 9])
    })

    it('지난 탭: 묶음 없이 지난 밥약 전부(확인할 밥약 포함)', () => {
        const s = meetingSections(list, 'past')
        expect(s.pending).toEqual([])
        expect(s.list.map(x => x.id)).toEqual([7, 6, 5])
    })
})
