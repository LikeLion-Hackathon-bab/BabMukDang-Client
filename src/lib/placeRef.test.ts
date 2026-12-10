import { describe, expect, it, vi } from 'vitest'

import {
    createPlaceResolver,
    isPoint,
    parsePlaceRef,
    placeLinkOf,
    placeSearchEmptyMessage,
    PLACE_SEARCH_RADIUS_M,
    refFromDoc,
    roundedPoint,
    safeKakaoPlaceUrl,
    RESOLVE_MEMO_MS,
    type KakaoLike,
    type KakaoPlaceDoc
} from './placeRef'
import { refindRestaurants } from '@/pages/match-onboarding/RestaurantPage'

const doc = (id: string, x = '127.0', y = '37.5'): KakaoPlaceDoc => ({
    id,
    place_name: `가게${id}`,
    x,
    y,
    road_address_name: `길 ${id}`
})

/** 쪽마다 정해 둔 결과를 주는 카카오 대역 */
function fakeKakao(
    pages: Record<string, KakaoPlaceDoc[][]>,
    address?: { x: string; y: string },
    // 정확도순(기준점 없음)일 때만 다른 결과를 주고 싶을 때
    accuracyPages: Record<string, KakaoPlaceDoc[][]> = {}
) {
    const calls: { q: string; o: Record<string, unknown> }[] = []
    const kakao: KakaoLike = {
        maps: {
            LatLng: class {
                constructor(
                    public lat: number,
                    public lng: number
                ) {}
            } as unknown as KakaoLike['maps']['LatLng'],
            services: {
                Status: {
                    OK: 'OK',
                    ZERO_RESULT: 'ZERO_RESULT',
                    ERROR: 'ERROR'
                },
                SortBy: { DISTANCE: 'distance', ACCURACY: 'accuracy' },
                Places: class {
                    keywordSearch(
                        q: string,
                        cb: (
                            d: KakaoPlaceDoc[],
                            s: string,
                            p?: { hasNextPage?: boolean }
                        ) => void,
                        o: Record<string, unknown> = {}
                    ) {
                        calls.push({ q, o })
                        if (q === '실패') return cb([], 'ERROR')
                        const list =
                            (o.sort !== 'distance' && accuracyPages[q]) ||
                            pages[q] ||
                            []
                        const page = (o.page as number) ?? 1
                        const data = list[page - 1] ?? []
                        cb(data, data.length ? 'OK' : 'ZERO_RESULT', {
                            hasNextPage: page < list.length
                        })
                    }
                } as unknown as KakaoLike['maps']['services']['Places'],
                Geocoder: class {
                    addressSearch(
                        _q: string,
                        cb: (d: { x: string; y: string }[], s: string) => void
                    ) {
                        if (address) cb([address], 'OK')
                        else cb([], 'ZERO_RESULT')
                    }
                } as unknown as NonNullable<
                    KakaoLike['maps']['services']['Geocoder']
                >
            }
        }
    }
    return { kakao, calls }
}

describe('장소 참조(C-KP1)', () => {
    it('검색 결과를 고르면 ID·링크·검색어·분류만 남긴다(이름·좌표 없음)', () => {
        const ref = refFromDoc(
            {
                id: '123',
                place_url: 'http://place.map.kakao.com/123',
                category_group_code: 'FD6'
            },
            '  김밥  천국 ',
            { query: '공릉역' }
        )
        expect(ref).toEqual({
            placeId: '123',
            placeUrl: 'http://place.map.kakao.com/123',
            query: '김밥 천국',
            group: 'FD6',
            near: { query: '공릉역' }
        })
        // 다른 곳 링크는 ID 로 만든다
        expect(
            refFromDoc({ id: '123', place_url: 'https://evil.test/123' }, 'q')
                .placeUrl
        ).toBe('https://place.map.kakao.com/123')
    })

    it('서버가 준 placeUrl 은 카카오 장소 페이지만 링크로 쓴다(PW-05)', () => {
        const evil = parsePlaceRef({
            query: 'a',
            placeId: '77',
            placeUrl: 'https://phishing.test/kakao'
        })
        expect(evil?.placeUrl).toBe('https://place.map.kakao.com/77')
        expect(placeLinkOf(evil)).toBe('https://place.map.kakao.com/77')
        // 번호가 다른 카카오 주소도 장소 ID 로 다시 만든다
        expect(
            placeLinkOf({
                placeId: '77',
                placeUrl: 'https://place.map.kakao.com/1'
            })
        ).toBe('https://place.map.kakao.com/77')
        // 화면 안에서 만든 참조에 이상한 주소가 들어와도 같다
        expect(
            placeLinkOf({ placeId: '5', placeUrl: 'javascript:alert(1)' })
        ).toBe('https://place.map.kakao.com/5')
        expect(safeKakaoPlaceUrl('http://place.map.kakao.com/12')).toBe(
            'https://place.map.kakao.com/12'
        )
        expect(safeKakaoPlaceUrl('https://m.place.map.kakao.com/12')).toBe(
            'https://place.map.kakao.com/12'
        )
        expect(
            safeKakaoPlaceUrl('https://place.map.kakao.com.evil.test/12')
        ).toBeNull()
        expect(
            safeKakaoPlaceUrl('https://place.map.kakao.com/12?x=1')
        ).toBeNull()
        expect(safeKakaoPlaceUrl(undefined)).toBeNull()
    })

    it('검색어는 서버가 받는 100자까지만 남긴다', () => {
        expect(refFromDoc({ id: '1' }, 'ㄱ'.repeat(150)).query).toHaveLength(
            100
        )
    })

    it('사람 위치가 드러날 수 있는 점은 소수 셋째 자리로 줄인다', () => {
        expect(roundedPoint(37.654321, 127.061234)).toEqual({
            lat: 37.654,
            lng: 127.061
        })
        expect(isPoint({ lat: 1, lng: 2 })).toBe(true)
        expect(isPoint({ query: 'a' })).toBe(false)
    })

    it('받은 값은 모르는 칸을 버리고, 링크는 ID·점·검색어 순으로 만든다', () => {
        expect(parsePlaceRef({ query: 'a', placeName: '가게', x: 1 })).toEqual({
            query: 'a'
        })
        expect(parsePlaceRef({ placeId: '1' })).toBeUndefined()
        expect(placeLinkOf({ placeId: '9', query: 'a' })).toBe(
            'https://place.map.kakao.com/9'
        )
        expect(placeLinkOf({ query: '공릉 역' })).toBe(
            'https://map.kakao.com/link/search/%EA%B3%B5%EB%A6%89%20%EC%97%AD'
        )
    })

    it('ID 가 같은 결과를 3쪽까지 찾는다', async () => {
        const { kakao, calls } = fakeKakao({
            국밥: [
                [doc('1'), doc('2')],
                [doc('3')],
                [doc('9', '127.1', '37.6')]
            ]
        })
        const r = createPlaceResolver(kakao)
        const found = await r.resolve({ placeId: '9', query: '국밥' })
        expect(found).toMatchObject({ lat: 37.6, lng: 127.1, name: '가게9' })
        expect(calls).toHaveLength(3)
    })

    it('기준점이 있으면 그 점에서 가까운 순으로 찾는다', async () => {
        const { kakao, calls } = fakeKakao({
            공릉역: [[doc('5', '127.07', '37.62')]],
            국밥: [[doc('1')]]
        })
        const r = createPlaceResolver(kakao)
        await r.resolve({
            placeId: '1',
            query: '국밥',
            near: { query: '공릉역' }
        })
        const last = calls[calls.length - 1]
        expect(last.q).toBe('국밥')
        expect(last.o.sort).toBe('distance')
        expect(last.o.location).toMatchObject({ lat: 37.62, lng: 127.07 })
    })

    it('가까운 순 3쪽에 없으면 정확도순으로 한 번 더 찾는다(C-PS1)', async () => {
        const { kakao, calls } = fakeKakao(
            {
                강남역: [[doc('5', '127.02', '37.49')]],
                역삼역: [[doc('11')], [doc('12')], [doc('13')]]
            },
            undefined,
            { 역삼역: [[doc('99')]] }
        )
        const r = createPlaceResolver(kakao)
        const got = await r.resolve({
            placeId: '99',
            query: '역삼역',
            near: { query: '강남역' }
        })
        expect(got).toBeDefined()
        const last = calls[calls.length - 1]
        expect(last.q).toBe('역삼역')
        expect(last.o.sort).toBeUndefined()
        expect(last.o.location).toMatchObject({ lat: 37.49, lng: 127.02 })
        expect(last.o.radius).toBe(20000)
    })

    it('못 찾으면 undefined(흔한 일), 카카오 호출 실패는 throw', async () => {
        const { kakao } = fakeKakao({ 국밥: [[doc('1')]] })
        const r = createPlaceResolver(kakao)
        await expect(
            r.resolve({ placeId: '404', query: '국밥' })
        ).resolves.toBeUndefined()
        await expect(
            r.resolve({ placeId: '1', query: '실패' })
        ).rejects.toThrow()
    })

    it('ID 없는 글자(공고 장소)는 첫 결과, 없으면 주소 검색', async () => {
        const { kakao } = fakeKakao({}, { x: '127.2', y: '37.3' })
        const r = createPlaceResolver(kakao)
        await expect(
            r.resolve({ query: '노원구 공릉로 1' })
        ).resolves.toMatchObject({
            lat: 37.3,
            lng: 127.2
        })
    })

    it('같은 참조는 10분 안에 다시 부르지 않는다', async () => {
        let now = 0
        const { kakao, calls } = fakeKakao({ 국밥: [[doc('1')]] })
        const r = createPlaceResolver(kakao, () => now)
        await r.resolve({ placeId: '1', query: '국밥' })
        await r.resolve({ placeId: '1', query: '국밥' })
        expect(calls).toHaveLength(1)
        now = RESOLVE_MEMO_MS + 1
        await r.resolve({ placeId: '1', query: '국밥' })
        expect(calls).toHaveLength(2)
    })

    it('식당 단계: 후보 id 순서대로 다시 찾고 약속 장소 식당을 맨 앞에 둔다', async () => {
        const resolver = {
            resolve: vi.fn(async () => ({ lat: 1, lng: 2, doc: doc('7') })),
            search: vi.fn(async (_ref: unknown, ids?: string[]) =>
                [doc('3'), doc('2')].filter(d => ids?.includes(d.id))
            )
        }
        const docs = await refindRestaurants(resolver, {
            candidateIds: ['7', '2', '3', '4'],
            pinnedId: '7',
            pinnedRef: { placeId: '7', query: '장어' },
            searchRef: { query: '장어', group: 'FD6' }
        })
        expect(docs.map(d => d.id)).toEqual(['7', '2', '3'])
        expect(docs[0]).toMatchObject({ pinned: true })
        expect(resolver.search).toHaveBeenCalledWith(
            { query: '장어', group: 'FD6' },
            ['2', '3', '4']
        )
    })
})

describe('placeSearchEmptyMessage', () => {
    it('반경 안에서 찾았으면 검색 반경 상수로 km 를 적는다', () => {
        expect(placeSearchEmptyMessage(true)).toBe(
            `근처 ${PLACE_SEARCH_RADIUS_M / 1000}km 안에 검색 결과가 없어요.`
        )
        expect(placeSearchEmptyMessage(true, 5000)).toBe(
            '근처 5km 안에 검색 결과가 없어요.'
        )
    })

    it('기준점 없이 찾았으면 반경을 말하지 않는다', () => {
        expect(placeSearchEmptyMessage(false)).toBe('검색 결과가 없어요.')
    })
})
