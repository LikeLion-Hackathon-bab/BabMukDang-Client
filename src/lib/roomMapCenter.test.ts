import { describe, expect, it, vi } from 'vitest'

import {
    DEFAULT_MAP_CENTER,
    kakaoPlaceSearcher,
    locateErrorMessage,
    resolveRoomMapCenter
} from './roomMapCenter'

const GONGNEUNG = { lat: 37.6255, lng: 127.0731 }
const YEOKSAM = { lat: 37.5006, lng: 127.0364 }
const HOME = { lat: 37.55, lng: 126.92 }

describe('조율방 지도 첫 중심(C-MAP3)', () => {
    it('공고 만날 장소를 찾으면 그곳에서 시작한다', async () => {
        const searchPlace = vi.fn(async () => GONGNEUNG)
        const r = await resolveRoomMapCenter({
            placeText: ' 공릉역 ',
            candidates: () => [YEOKSAM],
            searchPlace,
            grantedPosition: async () => HOME
        })
        expect(searchPlace).toHaveBeenCalledWith('공릉역')
        expect(r).toEqual({ center: GONGNEUNG, source: 'place' })
    })

    it('장소를 못 찾으면 이미 추가된 후보로', async () => {
        const r = await resolveRoomMapCenter({
            placeText: '어딘가 없는 곳',
            candidates: () => [{ lat: 0, lng: 0 }, YEOKSAM],
            searchPlace: async () => null,
            grantedPosition: async () => HOME
        })
        expect(r).toEqual({ center: YEOKSAM, source: 'candidate' })
    })

    it('장소 글자가 없고(초대방) 후보도 없으면 이미 허용된 현재 위치로', async () => {
        const searchPlace = vi.fn(async () => GONGNEUNG)
        const r = await resolveRoomMapCenter({
            placeText: undefined,
            candidates: () => [],
            searchPlace,
            grantedPosition: async () => HOME
        })
        expect(searchPlace).not.toHaveBeenCalled()
        expect(r).toEqual({ center: HOME, source: 'current' })
    })

    it('모두 없으면 기본값', async () => {
        const r = await resolveRoomMapCenter({
            placeText: '',
            candidates: () => [],
            searchPlace: async () => null,
            grantedPosition: async () => null
        })
        expect(r).toEqual({ center: DEFAULT_MAP_CENTER, source: 'default' })
    })

    it('검색이 오래 걸리거나 실패해도 기다리다 멈추지 않는다', async () => {
        const r = await resolveRoomMapCenter({
            placeText: '공릉역',
            candidates: () => [],
            searchPlace: () => new Promise(() => {}),
            grantedPosition: () => Promise.reject(new Error('x')),
            timeoutMs: 10
        })
        expect(r.source).toBe('default')
    })

    it('한국 밖 좌표는 쓰지 않는다', async () => {
        const r = await resolveRoomMapCenter({
            placeText: '공릉역',
            candidates: () => [],
            searchPlace: async () => ({ lat: 0, lng: 0 }),
            grantedPosition: async () => ({ lat: 40.7, lng: -74 })
        })
        expect(r.source).toBe('default')
    })
})

describe('카카오 장소·주소 검색', () => {
    const fake = (keyword: unknown[], address: unknown[]) => {
        const keywordSearch = vi.fn(
            (_q: string, cb: (d: unknown[], s: string) => void) =>
                cb(keyword, keyword.length ? 'OK' : 'ZERO_RESULT')
        )
        const addressSearch = vi.fn(
            (_q: string, cb: (d: unknown[], s: string) => void) =>
                cb(address, address.length ? 'OK' : 'ZERO_RESULT')
        )
        return {
            keywordSearch,
            addressSearch,
            services: {
                Places: class {
                    keywordSearch = keywordSearch
                },
                Geocoder: class {
                    addressSearch = addressSearch
                },
                Status: { OK: 'OK' }
            }
        }
    }

    it('장소 이름으로 먼저 찾고, 같은 글자는 다시 찾지 않는다', async () => {
        const f = fake([{ x: '127.0731', y: '37.6255' }], [])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const search = kakaoPlaceSearcher(f.services as any)
        expect(await search('공릉역-시험1')).toEqual(GONGNEUNG)
        expect(await search('공릉역-시험1')).toEqual(GONGNEUNG)
        expect(f.keywordSearch).toHaveBeenCalledTimes(1)
        expect(f.addressSearch).not.toHaveBeenCalled()
    })

    it('이름으로 없으면 주소로 찾는다', async () => {
        const f = fake([], [{ x: '127.0364', y: '37.5006' }])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const search = kakaoPlaceSearcher(f.services as any)
        expect(await search('역삼로 180-시험2')).toEqual(YEOKSAM)
    })

    it('SDK 가 없으면 null', async () => {
        expect(await kakaoPlaceSearcher(undefined)('공릉역-시험3')).toBeNull()
    })
})

describe('현재 위치 안내 문구', () => {
    it('권한 거부·미지원·실패를 나눠 안내한다', () => {
        expect(locateErrorMessage('denied')).toContain('위치 권한')
        expect(locateErrorMessage('unsupported')).toContain('쓸 수 없어요')
        expect(locateErrorMessage('failed')).toContain('찾지 못했어요')
    })
})
