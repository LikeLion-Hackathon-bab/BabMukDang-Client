// 카카오 지도 JavaScript 키를 VITE_KAKAO_MAP_JS_KEY 에서 읽어 SDK 주소를 만든다.
// 키는 번들에 들어가는 공개 값이다. 대신 카카오 콘솔의 "JavaScript SDK 도메인"에 등록된 주소에서만 동작한다.

type Env = Record<string, unknown>

export const KAKAO_MAP_KEY_ENV = 'VITE_KAKAO_MAP_JS_KEY'

/** 키가 비어 있으면 null. 지도 SDK를 받지 않고 화면에 안내를 띄운다. */
export const kakaoMapSdkUrlFromEnv = (env: Env): string | null => {
    const raw = env[KAKAO_MAP_KEY_ENV]
    const key = typeof raw === 'string' ? raw.trim() : ''
    if (!key) return null
    const params = new URLSearchParams({
        appkey: key,
        libraries: 'services',
        autoload: 'false'
    })
    return `https://dapi.kakao.com/v2/maps/sdk.js?${params.toString()}`
}

/** 'missing-key': 빌드에 키가 없음. 'load-failed': SDK를 받지 못함(네트워크 등). */
export type KakaoMapError = 'missing-key' | 'load-failed'

/** 지도를 못 띄울 때 화면에 보여 줄 문구. */
export const kakaoMapErrorMessage = (error: KakaoMapError): string =>
    error === 'missing-key'
        ? '지금은 지도를 불러올 수 없어요. 문제가 계속되면 설정 > 문의하기로 알려 주세요.'
        : '지도를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
