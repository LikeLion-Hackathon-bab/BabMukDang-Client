import { describe, expect, it } from 'vitest'
import { knownLabelMap } from '@/apis/foodCodes'
import { unsavableFoodMessage } from './profileFoodCheck'

const known = knownLabelMap()

describe('내 정보 수정: 저장되지 않는 음식 입력 알리기', () => {
    it('선택 항목만 넣었으면 통과한다', () => {
        expect(
            unsavableFoodMessage(['한식', '분식'], ['내장류'], known)
        ).toBeNull()
        expect(unsavableFoodMessage([], [], known)).toBeNull()
    })
    it('좋아하는 음식에 직접 쓴 글자가 있으면 알린다', () => {
        expect(unsavableFoodMessage(['한식', '떡볶이'], [], known)).toContain(
            '좋아하는 음식에 넣을 수 없는 항목이 있어요: 떡볶이'
        )
    })
    it('못 먹는 음식에 직접 쓴 글자가 있으면 알레르기 칸을 안내한다', () => {
        const message = unsavableFoodMessage(['한식'], ['고수'], known)
        expect(message).toContain(
            '못 먹는 음식에 넣을 수 없는 항목이 있어요: 고수'
        )
        expect(message).toContain('알레르기 칸')
    })
    it('두 칸에 같이 넣은 항목을 알린다', () => {
        expect(unsavableFoodMessage(['한식'], ['한식', '내장류'], known)).toBe(
            '좋아하는 음식과 못 먹는 음식에 같이 넣을 수 없어요: 한식'
        )
    })
})
