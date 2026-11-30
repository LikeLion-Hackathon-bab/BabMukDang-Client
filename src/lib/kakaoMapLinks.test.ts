import { describe, expect, it } from 'vitest'

import {
    isValidPoint,
    kakaoMapRouteUrl,
    kakaoMapSearchUrl,
    kakaoMapViewUrl,
    pickExactPlace
} from './kakaoMapLinks'

describe('카카오맵 링크(8번)', () => {
    const point = { name: '지우개 구리점', lat: 37.6033, lng: 127.1436 }
    it('크게 보기·길찾기·찾기 주소를 만든다', () => {
        expect(kakaoMapViewUrl(point)).toBe(
            'https://map.kakao.com/link/map/%EC%A7%80%EC%9A%B0%EA%B0%9C%20%EA%B5%AC%EB%A6%AC%EC%A0%90,37.6033,127.1436'
        )
        expect(kakaoMapRouteUrl(point)).toContain('/link/to/')
        expect(kakaoMapSearchUrl(' 지우개 구리점 ')).toBe(
            'https://map.kakao.com/link/search/%EC%A7%80%EC%9A%B0%EA%B0%9C%20%EA%B5%AC%EB%A6%AC%EC%A0%90'
        )
    })
    it('이름 안의 쉼표는 좌표 구분자와 섞이지 않게 바꾼다', () => {
        const url = kakaoMapViewUrl({ ...point, name: '밥,집' })
        expect(url).toBe(
            'https://map.kakao.com/link/map/%EB%B0%A5%20%EC%A7%91,37.6033,127.1436'
        )
    })
    it('한국 밖·빈 좌표는 지도에 올리지 않는다', () => {
        expect(isValidPoint(37.5, 127)).toBe(true)
        expect(isValidPoint(0, 0)).toBe(false)
        expect(isValidPoint(NaN, 127)).toBe(false)
        expect(isValidPoint('37.5', 127)).toBe(false)
    })
})

describe('이름으로 찾은 식당 고르기(옛 밥약)', () => {
    const doc = (name: string, y = '37.6031', x = '127.1431') => ({
        place_name: name,
        x,
        y,
        road_address_name: '경기 구리시 건원대로 10',
        address_name: '경기 구리시 인창동 1'
    })
    it('이름이 똑같은 곳이 하나면 그 위치를 쓴다', () => {
        expect(
            pickExactPlace('지우개 구리점', [
                doc('지우개 구리점 2호'),
                doc('지우개 구리점')
            ])
        ).toEqual({
            name: '지우개 구리점',
            lat: 37.6031,
            lng: 127.1431,
            address: '경기 구리시 건원대로 10'
        })
    })
    it('같은 이름이 여럿이면(체인점) 고르지 않는다', () => {
        expect(
            pickExactPlace('스타벅스', [
                doc('스타벅스'),
                doc('스타벅스', '37.5', '127.0')
            ])
        ).toBeNull()
    })
    it('비슷한 이름만 있거나 좌표가 이상하면 고르지 않는다', () => {
        expect(pickExactPlace('지우개', [doc('지우개 구리점')])).toBeNull()
        expect(pickExactPlace('지우개', [doc('지우개', '0', '0')])).toBeNull()
    })
})
