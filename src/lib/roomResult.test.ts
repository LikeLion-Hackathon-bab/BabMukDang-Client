import { describe, expect, it } from 'vitest'
import { stageResultMessage } from '@/components/features/onboarding/roomText'
import { meetingStep } from '@/components/features/meeting/meetingStep'

// 34번: 단계가 끝난 뒤에만 그 단계의 결과를 알린다(F57)
describe('stageResultMessage', () => {
    it('끝난 단계의 결과를 시안 문구로', () => {
        expect(stageResultMessage('date', { date: '8월 17일' })).toBe(
            '8월 17일로 날짜가 정해졌어요!'
        )
        expect(stageResultMessage('menu', { menu: '햄버거' })).toBe(
            '‘햄버거’로 메뉴가 정해졌어요!'
        )
        expect(stageResultMessage('menu', { menu: '불고기' })).toBe(
            '‘불고기’로 메뉴가 정해졌어요!'
        )
        expect(
            stageResultMessage('location-vote', { location: '검증로' })
        ).toBe('검증로에서 만나요!')
        expect(
            stageResultMessage('restaurant', { restaurant: '확정 초밥집' })
        ).toBe('확정 초밥집 식당에서 만나요!')
    })
    it('메뉴 제외는 고른 것이 없어도 결과다', () => {
        expect(stageResultMessage('exclude-menu', {})).toBe(
            '메뉴 제외 없이 진행해요!'
        )
        expect(
            stageResultMessage('exclude-menu', {
                'exclude-menu': ['자장면', '떡볶이']
            })
        ).toBe('자장면, 떡볶이 메뉴는 빼고 골라요!')
    })
    it('결과가 아직 없으면 undefined(기다림), 결과가 없는 단계는 null', () => {
        expect(stageResultMessage('menu', {})).toBeUndefined()
        expect(stageResultMessage('location-vote', {})).toBeUndefined()
        expect(stageResultMessage('location', { location: 'x' })).toBeNull()
        expect(stageResultMessage('waiting', {})).toBeNull()
    })
})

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
    it('시각 형식을 모르면 약속 잡기', () => {
        expect(meetingStep({ isCompleted: false, time: '' }, now)).toBe(2)
    })
})
