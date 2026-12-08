import { describe, expect, it } from 'vitest'
import type {
    MenuRecommendationDetail,
    MenuRecommendationItem
} from '@/apis/recommendation'
import {
    RECENT_MODE_KEY,
    addHidden,
    emptyLocal,
    isPicked,
    localFromDetail,
    patchLocal,
    readRecentMode,
    reasonsOf,
    removeHidden,
    saveRecentMode,
    visibleItems
} from './menuRecommendLocal'

const item = (
    code: string | null,
    label: string,
    over: Partial<MenuRecommendationItem> = {}
): MenuRecommendationItem => ({
    code,
    label,
    score: null,
    reasons: [],
    ...over
})

const memoryStorage = () => {
    const m = new Map<string, string>()
    return {
        getItem: (k: string) => m.get(k) ?? null,
        setItem: (k: string, v: string) => void m.set(k, v)
    }
}

describe('최근 먹은 메뉴 설정 저장', () => {
    it('저장한 값을 읽고, 없거나 모르는 값이면 EXCLUDE', () => {
        const s = memoryStorage()
        expect(readRecentMode(s)).toBe('EXCLUDE')
        saveRecentMode('PENALIZE', s)
        expect(s.getItem(RECENT_MODE_KEY)).toBe('PENALIZE')
        expect(readRecentMode(s)).toBe('PENALIZE')
        s.setItem(RECENT_MODE_KEY, '???')
        expect(readRecentMode(s)).toBe('EXCLUDE')
    })
    it('저장소를 못 쓰면 오류 없이 기본값', () => {
        const broken = {
            getItem: () => {
                throw new Error('blocked')
            },
            setItem: () => {
                throw new Error('blocked')
            }
        }
        expect(readRecentMode(broken)).toBe('EXCLUDE')
        expect(() => saveRecentMode('PENALIZE', broken)).not.toThrow()
    })
    it('브라우저 저장소 자체를 열 수 없어도(사이트 데이터 차단) 화면이 깨지지 않는다', () => {
        const had = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
        Object.defineProperty(globalThis, 'localStorage', {
            configurable: true,
            get: () => {
                throw new Error('SecurityError')
            }
        })
        try {
            expect(readRecentMode()).toBe('EXCLUDE')
            expect(() => saveRecentMode('PENALIZE')).not.toThrow()
        } finally {
            if (had) Object.defineProperty(globalThis, 'localStorage', had)
            else delete (globalThis as { localStorage?: unknown }).localStorage
        }
    })
})

describe('patchLocal: 추천마다 화면 값 고치기', () => {
    it('같은 추천이면 고치고, 사용자가 바꾼 것은 touched 로 남긴다', () => {
        const prev = { ...emptyLocal(1), hidden: ['A'] }
        const next = patchLocal(
            prev,
            1,
            1,
            p => ({ hidden: [...p.hidden, 'B'] }),
            true
        )
        expect(next.hidden).toEqual(['A', 'B'])
        expect(next.touched).toBe(true)
        // 서버 응답으로 맞춘 것(byUser=false)은 touched 를 풀지 않는다
        expect(patchLocal(next, 1, 1, () => ({ rating: 'GOOD' })).touched).toBe(
            true
        )
    })
    it('지금 추천이 바뀌었으면 빈 값에서 시작한다', () => {
        const prev = { ...emptyLocal(1), hidden: ['A'], touched: true }
        expect(patchLocal(prev, 2, 2, () => ({ rating: 'BAD' }))).toEqual({
            ...emptyLocal(2),
            rating: 'BAD'
        })
    })
    it('지난 추천에 늦게 온 응답은 지금 화면을 바꾸지 않는다', () => {
        const prev = { ...emptyLocal(2), hidden: ['X'] }
        expect(patchLocal(prev, 1, 2, () => ({ hidden: [] }))).toBe(prev)
    })
})

describe('localFromDetail: 다시 받은 추천 상세로 채우기', () => {
    const detail = {
        recommendationId: 7,
        items: [],
        excludedCodes: [],
        selected: { code: 'K1', label: '김치찌개', selectedAt: '' },
        feedback: { notInterested: ['K2'], rating: 'GOOD' }
    } as MenuRecommendationDetail
    it('고른 것·숨긴 것·평가를 받아 온다', () => {
        expect(localFromDetail(emptyLocal(7), detail, 7)).toEqual({
            id: 7,
            hidden: ['K2'],
            selected: { code: 'K1', label: '김치찌개' },
            rating: 'GOOD',
            touched: false
        })
    })
    it('그사이 사용자가 바꿨으면 덮지 않는다', () => {
        const mine = { ...emptyLocal(7), hidden: ['Z'], touched: true }
        expect(localFromDetail(mine, detail, 7)).toBe(mine)
    })
    it('고른 것이 없고 피드백이 비어 있으면 빈 값', () => {
        const bare = {
            ...detail,
            selected: null,
            feedback: undefined
        } as unknown as MenuRecommendationDetail
        expect(localFromDetail(emptyLocal(7), bare, 7)).toEqual(emptyLocal(7))
    })
})

describe('목록 계산', () => {
    it('숨긴 코드는 빼고, 코드 없는 메뉴는 늘 보인다', () => {
        const items = [item('A', '가'), item(null, '나'), item('B', '다')]
        expect(visibleItems(items, ['A']).map(i => i.label)).toEqual([
            '나',
            '다'
        ])
    })
    it('숨기기·되돌리기는 같은 코드를 두 번 넣지 않는다', () => {
        expect(addHidden(['A'], 'A')).toEqual(['A'])
        expect(addHidden(['A'], 'B')).toEqual(['A', 'B'])
        expect(removeHidden(['A', 'B'], 'A')).toEqual(['B'])
    })
    it('고른 메뉴는 코드로, 코드가 없으면 이름으로 맞춘다', () => {
        expect(
            isPicked({ code: 'A', label: '가' }, item('A', '다른 이름'))
        ).toBe(true)
        expect(isPicked({ code: null, label: '나' }, item(null, '나'))).toBe(
            true
        )
        expect(isPicked(null, item('A', '가'))).toBe(false)
        expect(isPicked({ code: 'A', label: '가' }, item('B', '가'))).toBe(
            false
        )
    })
    it('최근에 먹은 메뉴는 같은 뜻의 이유 문장을 뺀다', () => {
        const reasons = ['최근에 먹은 메뉴예요', '좋아하는 국물 요리예요']
        expect(reasonsOf(item('A', '가', { reasons, recent: true }))).toEqual([
            '좋아하는 국물 요리예요'
        ])
        expect(reasonsOf(item('A', '가', { reasons }))).toEqual(reasons)
    })
})
