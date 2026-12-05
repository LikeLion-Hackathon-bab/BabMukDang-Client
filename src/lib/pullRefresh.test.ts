import { describe, expect, it, vi } from 'vitest'

import {
    PULL_LIMIT,
    PULL_MENUS,
    PULL_TRIGGER,
    dampPull,
    mealLabel,
    defineMenu,
    menuAvoidOf,
    menuIsAvoided,
    menusFor,
    pickNextMenu,
    shouldStartPull,
    undampPull
} from './pullRefresh'

describe('당겨서 새로고침 거리(C-PTR1)', () => {
    it('당길수록 덜 내려가고 상한을 넘지 않는다', () => {
        expect(dampPull(-10)).toBe(0)
        expect(dampPull(0)).toBe(0)
        const a = dampPull(40)
        const b = dampPull(80)
        expect(a).toBeGreaterThan(15)
        expect(b - a).toBeLessThan(a)
        expect(dampPull(100000)).toBeLessThan(PULL_LIMIT)
    })
    it('손가락으로 약 135px 당기면 새로고침 거리에 닿는다', () => {
        expect(dampPull(125)).toBeLessThan(PULL_TRIGGER)
        expect(dampPull(140)).toBeGreaterThanOrEqual(PULL_TRIGGER)
    })
    it('undampPull 은 dampPull 을 되돌린다', () => {
        for (const x of [0, 10, 60, 135, 300]) {
            expect(undampPull(dampPull(x))).toBeCloseTo(x, 5)
        }
    })
    it('맨 위에서 아래로, 세로가 더 클 때만 시작한다', () => {
        expect(shouldStartPull(0, 0, 3)).toBe(true)
        expect(shouldStartPull(-2, 1, 3)).toBe(true)
        expect(shouldStartPull(5, 0, 3)).toBe(false)
        expect(shouldStartPull(0, 0, -3)).toBe(false)
        expect(shouldStartPull(0, 8, 3)).toBe(false)
    })
})

describe('추천 메뉴 고르기', () => {
    it('바로 앞 메뉴는 다시 고르지 않는다', () => {
        for (let i = 0; i < 50; i++) {
            const r = i / 50
            const id = pickNextMenu(
                [PULL_MENUS[0].id, PULL_MENUS[1].id],
                () => r
            )?.id
            expect(id).not.toBe(PULL_MENUS[0].id)
            expect(id).not.toBe(PULL_MENUS[1].id)
        }
    })
    it('random 이 1에 가까워도 목록 밖으로 나가지 않는다', () => {
        expect(pickNextMenu([], () => 0.9999999)).toBe(
            PULL_MENUS[PULL_MENUS.length - 1]
        )
    })
    it('모두 빼면 전체에서 고른다', () => {
        const all = PULL_MENUS.map(m => m.id)
        expect(pickNextMenu(all, () => 0)).toBe(PULL_MENUS[0])
    })
    it('메뉴 코드는 겹치지 않는다', () => {
        expect(new Set(PULL_MENUS.map(m => m.id)).size).toBe(PULL_MENUS.length)
    })
})

// E-02: 홈 메뉴 문구가 내 알레르기·못 먹는 것을 피한다
describe('알레르기·못 먹는 것 빼고 고르기', () => {
    const profile = (over: Parameters<typeof menuAvoidOf>[0] = {}) =>
        menuAvoidOf({ allergies: [], dislikes: [], ...over })
    const names = (list: { name: string }[]) => list.map(m => m.name)

    it('갑각류 알레르기면 짬뽕·해물칼국수를 빼고, 모든 메뉴에 재료 묶음 코드가 있다', () => {
        const left = names(
            menusFor(profile({ allergies: [{ code: '90020005' }] }))
        )
        expect(left).not.toContain('짬뽕')
        expect(left).not.toContain('해물칼국수')
        expect(left).toContain('불고기')
        for (const m of PULL_MENUS) expect(Array.isArray(m.avoid)).toBe(true)
    })

    it('밀가루 알레르기면 면·튀김 메뉴가 빠진다', () => {
        const left = names(
            menusFor(profile({ allergies: [{ code: '90020007' }] }))
        )
        for (const n of ['자장면', '우동', '돈가스', '토마토 스파게티'])
            expect(left).not.toContain(n)
    })

    it('못 먹는 것(내장류)도 뺀다', () => {
        const left = names(
            menusFor(profile({ dislikes: [{ code: '90020008' }] }))
        )
        expect(left).not.toContain('순대국밥')
    })

    it('직접 입력한 알레르기는 묶음으로 바꿔 뺀다(새우 → 갑각류)', () => {
        const left = names(menusFor(profile({ customAllergyLabels: ['새우'] })))
        expect(left).not.toContain('짬뽕')
    })

    it('직접 입력한 못 먹는 음식은 메뉴 이름으로도 뺀다', () => {
        const avoid = profile({ customDislikedFoods: ['돈 가스'] })
        const katsu = PULL_MENUS.find(m => m.name === '돈가스')!
        expect(menuIsAvoided(katsu, avoid)).toBe(true)
    })

    it('알레르기가 없으면 그대로', () => {
        expect(menusFor(profile())).toHaveLength(PULL_MENUS.length)
    })

    it('전부 걸리면 빈 목록이고 고를 메뉴가 없다(null)', () => {
        const all = profile({
            allergies: [
                '90020001',
                '90020002',
                '90020004',
                '90020005',
                '90020006',
                '90020007'
            ].map(code => ({ code })),
            dislikes: [
                '90020008',
                '90020009',
                '90020010',
                '90020011',
                '90020012'
            ].map(code => ({ code })),
            customDislikedFoods: ['국', '찌개', '밥', '고기', '탕', '닭', '찜']
        })
        const left = menusFor(all)
        expect(names(left)).toEqual([])
        expect(pickNextMenu([], Math.random, left)).toBeNull()
    })

    it('고른 메뉴는 늘 걸리지 않는 목록 안에서', () => {
        const list = menusFor(profile({ allergies: [{ code: '90020001' }] }))
        for (let i = 0; i < 20; i++) {
            const m = pickNextMenu([], () => i / 20, list)
            expect(
                m &&
                    menuIsAvoided(
                        m,
                        profile({ allergies: [{ code: '90020001' }] })
                    )
            ).toBe(false)
        }
    })
})

describe('끼니 이름', () => {
    it.each([
        [4, '야식'],
        [5, '아침'],
        [9, '아침'],
        [10, '점심'],
        [14, '점심'],
        [15, '저녁'],
        [20, '저녁'],
        [21, '야식'],
        [0, '야식']
    ])('%i시는 %s', (h, label) => {
        expect(mealLabel(h)).toBe(label)
    })
})

// E-02: 직접 입력한 알레르기를 메뉴 이름뿐 아니라 재료 낱말(같은 뜻 낱말 포함)과도 맞춘다
describe('재료 낱말로 빼기', () => {
    const left = (...words: string[]) =>
        menusFor(menuAvoidOf({ customAllergyLabels: words })).map(m => m.name)

    it.each([
        ['돼지', ['제육덮밥', '김치찌개', '돈가스']],
        ['돼지고기', ['제육덮밥', '자장면']],
        ['돈', ['감자탕']],
        ['소고기', ['불고기', '설렁탕']],
        ['쇠고기', ['불고기', '비빔밥']],
        ['닭', ['삼계탕', '찜닭', '양념치킨']],
        ['닭고기', ['닭갈비']],
        ['콩', ['된장찌개', '순두부찌개']],
        ['대두', ['불고기']],
        ['메밀', ['물냉면']],
        ['오징어', ['짬뽕', '순두부찌개']],
        ['조개', ['해물칼국수', '된장찌개']],
        ['굴', ['짬뽕']],
        ['새우', ['김치찌개', '순대국밥']],
        ['게', ['김밥']],
        ['우유', ['오므라이스', '토마토 스파게티']],
        ['땅콩', ['양념치킨']],
        ['잣', ['삼계탕']],
        ['토마토', ['함박스테이크']],
        ['멸치', ['잔치국수']]
    ])('%s 를 입력하면 재료에 든 메뉴를 뺀다', (word, gone) => {
        const names = left(word)
        for (const n of gone) expect(names, `${word} → ${n}`).not.toContain(n)
    })

    it('간장·고추장·된장이 든 메뉴는 밀·대두가 든 것으로 본다', () => {
        const wheat = menusFor(
            menuAvoidOf({ allergies: [{ code: '90020007' }] })
        ).map(m => m.name)
        for (const n of ['불고기', '비빔밥', '된장찌개', '찜닭'])
            expect(wheat).not.toContain(n)
        const soy = left('대두')
        for (const n of ['불고기', '제육덮밥', '된장찌개', '자장면'])
            expect(soy).not.toContain(n)
    })

    it('짧은 낱말을 다른 낱말 안에서 찾지 않는다(소 ≠ 소면)', () => {
        expect(left('소')).toContain('삼계탕')
        expect(left('소')).not.toContain('불고기')
    })

    it('모든 메뉴에 재료 낱말이 있다', () => {
        for (const m of PULL_MENUS)
            expect(m.ingredients?.length, m.name).toBeGreaterThan(0)
    })

    it('표에 모르는 재료가 있으면 개발 중에는 바로 알리고, 배포본에서는 그 낱말만 뺀다', () => {
        expect(() => defineMenu('1', '시험', ['없는재료'])).toThrow(
            '모르는 재료: 없는재료'
        )
        expect(() => defineMenu('1', '시험', [], ['없는묶음'])).toThrow()
        vi.stubEnv('DEV', false)
        try {
            const m = defineMenu(
                '1',
                '시험',
                ['없는재료', '새우'],
                ['없는묶음']
            )
            expect(m.ingredients).toEqual(['새우'])
            expect(m.avoid).toEqual(['90020005'])
        } finally {
            vi.unstubAllEnvs()
        }
    })
})
