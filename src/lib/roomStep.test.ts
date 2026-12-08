import { describe, expect, it } from 'vitest'
import { allRecentMenusEmpty, roomStep } from './roomStep'
import { TIE_BANNER_COPY, stageBannerOf } from './roomNotice'

describe('조율 단계 번호', () => {
    it('공고방은 5단계, 초대방은 7단계', () => {
        expect(roomStep('announcement', 'exclude-menu')).toEqual({
            current: 3,
            total: 5
        })
        expect(roomStep('invitation', 'exclude-menu')).toEqual({
            current: 5,
            total: 7
        })
        expect(roomStep('invitation', 'restaurant')).toEqual({
            current: 7,
            total: 7
        })
    })
    it('대기실·완료는 번호가 없다', () => {
        expect(roomStep('announcement', 'waiting')).toBeNull()
        expect(roomStep('invitation', 'finish')).toBeNull()
        expect(roomStep(undefined, 'menu')).toBeNull()
    })
})

describe('모두 최근 메뉴 없음', () => {
    const state = (lists: unknown[][]) => ({
        stage: 'exclude-menu',
        initialState: lists.map((menuList, i) => ({
            userId: String(i),
            menuList
        }))
    })
    it('모두 비었을 때만 true', () => {
        expect(allRecentMenusEmpty(state([[], []]))).toBe(true)
        expect(
            allRecentMenusEmpty(state([[], [{ code: '1', label: '김밥' }]]))
        ).toBe(false)
    })
    it('다른 단계나 아직 상태가 없으면 false', () => {
        expect(allRecentMenusEmpty({ stage: 'menu', initialState: [] })).toBe(
            false
        )
        expect(allRecentMenusEmpty(state([]))).toBe(false)
        expect(allRecentMenusEmpty(null)).toBe(false)
    })
})

describe('동점 배너', () => {
    it('동점일 때만 배너 문구', () => {
        expect(stageBannerOf({ reason: 'tie' })).toBe(TIE_BANNER_COPY)
        expect(stageBannerOf({ reason: 'no-common-date' })).toBeNull()
        expect(stageBannerOf(undefined)).toBeNull()
    })
})
