import { describe, expect, it } from 'vitest'
import { stageResultMessage } from '@/components/features/onboarding/roomText'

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
        expect(
            stageResultMessage('restaurant', { restaurant: '연어초밥 식당' })
        ).toBe('연어초밥 식당에서 만나요!')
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
