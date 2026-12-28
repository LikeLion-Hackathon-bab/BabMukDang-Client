import { hasLink } from '@owner/lib/news'

// 가게 정보 검사(서버와 같은 규칙). 신청과 가게 정보 고치기가 같이 쓴다.
export interface MerchantForm {
    name: string
    address: string
    phone: string
    kakaoPlaceUrl: string
}

export type MerchantFormErrors = Partial<Record<keyof MerchantForm, string>>

const KAKAO_PLACE = /^https?:\/\/place\.map\.kakao\.com\/\d+\/?$/

export function validateMerchantForm(form: MerchantForm): MerchantFormErrors {
    const errors: MerchantFormErrors = {}
    const name = form.name.trim()
    if (name.length < 1 || name.length > 100)
        errors.name = '가게 이름을 1~100자로 써 주세요.'
    else if (hasLink(name))
        errors.name = '가게 이름에는 인터넷 주소를 넣을 수 없어요.'
    const address = form.address.trim()
    if (address.length < 5 || address.length > 200)
        errors.address =
            '주소를 5~200자로 써 주세요. 예: 서울 마포구 월드컵로 1'
    const phone = form.phone.trim()
    if (!/^[\d-]{9,13}$/.test(phone))
        errors.phone = '전화번호는 숫자와 하이픈(-)으로 9~13자예요.'
    const url = form.kakaoPlaceUrl.trim()
    if (url && !KAKAO_PLACE.test(url))
        errors.kakaoPlaceUrl =
            '카카오맵에서 가게를 연 뒤 공유 → 링크 복사한 주소를 넣어 주세요. 예: https://place.map.kakao.com/12345678'
    return errors
}

/** 카카오맵 공유 글에 섞여 붙여 넣어도 주소만 뽑는다 */
export function pickKakaoPlaceUrl(text: string): string {
    const m = text.match(/https?:\/\/place\.map\.kakao\.com\/\d+/)
    return m ? m[0] : text.trim()
}
