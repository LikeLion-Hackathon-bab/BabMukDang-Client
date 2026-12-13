import { describe, expect, it } from 'vitest'
import { pickKakaoPlaceUrl, validateMerchantForm } from './merchantForm'

const ok = {
    name: '한빛국밥 마포점',
    address: '서울 마포구 월드컵로 1',
    phone: '02-123-4567',
    kakaoPlaceUrl: ''
}

describe('가게 정보 검사', () => {
    it('맞는 입력', () => {
        expect(validateMerchantForm(ok)).toEqual({})
        expect(
            validateMerchantForm({
                ...ok,
                kakaoPlaceUrl: 'https://place.map.kakao.com/12345678'
            })
        ).toEqual({})
    })
    it('틀린 입력', () => {
        const e = validateMerchantForm({
            name: '',
            address: '서울',
            phone: '02',
            kakaoPlaceUrl: 'https://map.kakao.com/x'
        })
        expect(Object.keys(e).sort()).toEqual([
            'address',
            'kakaoPlaceUrl',
            'name',
            'phone'
        ])
        expect(
            validateMerchantForm({ ...ok, name: 'www.가게.com' }).name
        ).toContain('인터넷 주소')
        expect(
            validateMerchantForm({ ...ok, phone: '02)123-4567' }).phone
        ).toBeTruthy()
    })
    it('공유 글에서 카카오맵 주소만 뽑는다', () => {
        expect(
            pickKakaoPlaceUrl(
                '[카카오맵] 한빛국밥 https://place.map.kakao.com/123 서울'
            )
        ).toBe('https://place.map.kakao.com/123')
        expect(pickKakaoPlaceUrl(' 그냥 글 ')).toBe('그냥 글')
    })
})
