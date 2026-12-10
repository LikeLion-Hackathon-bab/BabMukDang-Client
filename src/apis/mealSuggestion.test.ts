import { beforeEach, describe, expect, it, vi } from 'vitest'

const get = vi.fn()
const put = vi.fn()
vi.mock('./client', () => ({
    client: {
        get: (...a: unknown[]) => get(...a),
        put: (...a: unknown[]) => put(...a)
    }
}))

import {
    getMealSuggestion,
    parseMealSuggestion,
    putMealExtras,
    putMealSuggestion
} from './mealSuggestion'

const body = {
    status: 'PENDING',
    analysis: 'SUCCEEDED',
    revision: 0,
    current: null,
    candidates: [{ code: '01014004', label: '비빔밥', confidence: 0.6 }]
}

describe('meal-suggestion API', () => {
    beforeEach(() => {
        get.mockReset()
        put.mockReset()
    })

    it('204면 null', async () => {
        get.mockResolvedValue({ status: 204, data: '' })
        expect(await getMealSuggestion(7)).toBeNull()
        expect(get).toHaveBeenCalledWith(
            expect.stringMatching(/\/articles\/7\/meal-suggestion$/)
        )
    })

    it('감싸지 않은 본문과 {code,message,data} 본문을 둘 다 읽는다', async () => {
        get.mockResolvedValue({ status: 200, data: body })
        expect(await getMealSuggestion(7)).toEqual(body)
        expect(
            parseMealSuggestion({ code: 200, message: 'OK', data: body })
        ).toEqual(body)
    })

    it('모르는 모양이면 null', () => {
        expect(parseMealSuggestion(null)).toBeNull()
        expect(parseMealSuggestion({ status: 'WHAT' })).toBeNull()
        expect(
            parseMealSuggestion({ code: 200, message: '', data: null })
        ).toBeNull()
    })

    it('PUT 본문은 {code}, 다 아니에요는 {code:null}', async () => {
        put.mockResolvedValue({
            status: 200,
            data: { ...body, status: 'DISMISSED' }
        })
        await putMealSuggestion(7, '01014004')
        await putMealSuggestion(7, null)
        expect(put).toHaveBeenNthCalledWith(
            1,
            expect.stringMatching(/\/articles\/7\/meal-suggestion$/),
            { code: '01014004' }
        )
        expect(put).toHaveBeenNthCalledWith(
            2,
            expect.stringMatching(/\/articles\/7\/meal-suggestion$/),
            { code: null }
        )
    })

    it('analysis·revision이 없는 예전 응답은 SUCCEEDED·null로 읽는다', () => {
        const old = {
            status: 'PENDING',
            current: null,
            candidates: body.candidates
        }
        expect(parseMealSuggestion(old)).toEqual({
            ...old,
            analysis: 'SUCCEEDED',
            revision: null
        })
        expect(
            parseMealSuggestion({ ...body, analysis: 'WHAT', revision: 1.5 })
        ).toMatchObject({ analysis: 'SUCCEEDED', revision: null })
        expect(
            parseMealSuggestion({ ...body, analysis: 'PROCESSING' })
        ).toMatchObject({ analysis: 'PROCESSING', revision: 0 })
    })

    it('revision을 주면 본문에 넣는다', async () => {
        put.mockResolvedValue({ status: 200, data: body })
        await putMealSuggestion(7, '02011027', 3)
        await putMealSuggestion(7, null, 0)
        await putMealSuggestion(7, '02011027', null)
        expect(put.mock.calls.map(c => c[1])).toEqual([
            { code: '02011027', revision: 3 },
            { code: null, revision: 0 },
            { code: '02011027' }
        ])
    })
})

describe('같이 먹은 메뉴(extras)', () => {
    beforeEach(() => put.mockReset())
    const main = { code: '02011027', label: '자장면' }

    it('예전 서버처럼 extras·extraCandidates가 없으면 두 필드 모두 undefined', () => {
        const parsed = parseMealSuggestion({ ...body, current: main })
        expect(parsed).not.toHaveProperty('extras')
        expect(parsed).not.toHaveProperty('extraCandidates')
    })

    it('모양이 틀린 항목·중복·대표와 같은 코드는 버리고, 모르는 kind는 SIDE로 읽는다', () => {
        const parsed = parseMealSuggestion({
            ...body,
            status: 'CONFIRMED',
            current: main,
            extras: [
                { code: '10014001', label: '탕수육', kind: 'MAIN' },
                { code: '10014001', label: '탕수육', kind: 'MAIN' },
                { code: '02011027', label: '자장면', kind: 'MAIN' },
                { code: 7, label: '이상한 값' },
                null,
                { code: '12011008', label: '단무지무침', kind: 'WHAT' }
            ],
            extraCandidates: [
                {
                    code: '06012001',
                    label: '군만두',
                    confidence: 0.41,
                    kind: 'SIDE'
                },
                { code: '02011027', label: '자장면', confidence: 0.9 }
            ]
        })
        expect(parsed?.extras).toEqual([
            { code: '10014001', label: '탕수육', kind: 'MAIN' },
            { code: '12011008', label: '단무지무침', kind: 'SIDE' }
        ])
        expect(parsed?.extraCandidates).toEqual([
            {
                code: '06012001',
                label: '군만두',
                confidence: 0.41,
                kind: 'SIDE'
            }
        ])
    })

    it('빈 배열은 빈 배열로 둔다(새 서버, 아직 없음)', () => {
        const parsed = parseMealSuggestion({
            ...body,
            current: main,
            extras: [],
            extraCandidates: []
        })
        expect(parsed?.extras).toEqual([])
        expect(parsed?.extraCandidates).toEqual([])
    })

    it('PUT .../extras 본문은 {codes, revision}, revision이 없으면 codes만', async () => {
        put.mockResolvedValue({
            status: 200,
            data: { ...body, current: main, extras: [] }
        })
        const next = await putMealExtras(7, ['10014001'], 3)
        await putMealExtras(7, [], null)
        expect(put).toHaveBeenNthCalledWith(
            1,
            expect.stringMatching(/\/articles\/7\/meal-suggestion\/extras$/),
            { codes: ['10014001'], revision: 3 }
        )
        expect(put.mock.calls[1][1]).toEqual({ codes: [] })
        expect(next?.extras).toEqual([])
    })
})
