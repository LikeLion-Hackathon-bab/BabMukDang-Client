import { describe, expect, it } from 'vitest'
import {
    CUSTOM_ALLERGY_COUNT_MESSAGE,
    CUSTOM_ALLERGY_LENGTH_MESSAGE,
    customAllergyProblem
} from './customAllergy'

describe('customAllergyProblem (CE-21)', () => {
    const labels = (n: number) =>
        Array.from({ length: n }, (_, i) => `알레르기${i}`)

    it('10개까지는 통과, 11개부터 막는다', () => {
        expect(customAllergyProblem(labels(10))).toBeNull()
        expect(customAllergyProblem(labels(11))).toBe(
            CUSTOM_ALLERGY_COUNT_MESSAGE
        )
    })

    it('같은 이름은 한 개로 센다(서버도 중복을 지운다)', () => {
        expect(customAllergyProblem([...labels(10), '알레르기0'])).toBeNull()
    })

    it('20자를 넘으면 막는다', () => {
        expect(customAllergyProblem(['가'.repeat(20)])).toBeNull()
        expect(customAllergyProblem(['가'.repeat(21)])).toBe(
            CUSTOM_ALLERGY_LENGTH_MESSAGE
        )
    })
})
