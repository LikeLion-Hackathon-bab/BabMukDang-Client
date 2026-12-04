import { describe, expect, it } from 'vitest'

import {
    PULL_MAX,
    PULL_MENUS,
    PULL_TRIGGER,
    dampPull,
    mealLabel,
    pickNextMenu,
    shouldStartPull
} from './pullRefresh'

describe('당겨서 새로고침 거리(C-PTR1)', () => {
    it('손가락 거리의 절반만 내려가고 최대에서 멈춘다', () => {
        expect(dampPull(-10)).toBe(0)
        expect(dampPull(0)).toBe(0)
        expect(dampPull(40)).toBe(20)
        expect(dampPull(1000)).toBe(PULL_MAX)
    })
    it('손가락으로 128px 당기면 새로고침 거리에 닿는다', () => {
        expect(dampPull(127)).toBeLessThan(PULL_TRIGGER)
        expect(dampPull(128)).toBeGreaterThanOrEqual(PULL_TRIGGER)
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
            ).id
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
