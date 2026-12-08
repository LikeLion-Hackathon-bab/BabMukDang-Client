import { describe, expect, it } from 'vitest'

import { kakaoMapErrorMessage, kakaoMapSdkUrlFromEnv } from './kakaoMapEnv'

describe('kakaoMapSdkUrlFromEnv', () => {
    it('키가 있으면 services 라이브러리와 autoload=false 로 주소를 만든다', () => {
        const url = kakaoMapSdkUrlFromEnv({ VITE_KAKAO_MAP_JS_KEY: ' abc123 ' })
        expect(url).toBe(
            'https://dapi.kakao.com/v2/maps/sdk.js?appkey=abc123&libraries=services&autoload=false'
        )
    })

    it('키가 없거나 비어 있으면 null', () => {
        expect(kakaoMapSdkUrlFromEnv({})).toBeNull()
        expect(
            kakaoMapSdkUrlFromEnv({ VITE_KAKAO_MAP_JS_KEY: '   ' })
        ).toBeNull()
        expect(kakaoMapSdkUrlFromEnv({ VITE_KAKAO_MAP_JS_KEY: 1 })).toBeNull()
    })

    it('키에 특수문자가 섞여도 주소가 깨지지 않는다', () => {
        const url = kakaoMapSdkUrlFromEnv({ VITE_KAKAO_MAP_JS_KEY: 'a&b' })
        expect(url).toContain('appkey=a%26b&')
    })
})

describe('kakaoMapErrorMessage', () => {
    it('키 누락과 불러오기 실패를 다른 문구로 알린다', () => {
        expect(kakaoMapErrorMessage('missing-key')).toContain(
            '지금은 지도를 불러올 수 없어요'
        )
        expect(kakaoMapErrorMessage('load-failed')).toContain(
            '불러오지 못했어요'
        )
    })
})
