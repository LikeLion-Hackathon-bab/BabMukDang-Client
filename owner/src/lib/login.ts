// 사장님 웹 카카오 로그인 시작 주소. 서버의 kakao-owner 등록을 쓴다(같은 카카오 앱, 돌아올 곳만 사장님 웹).
export const OWNER_KAKAO_PATH = '/oauth2/authorization/kakao-owner'

export function ownerKakaoLoginUrl(
    serverUrl: string | undefined = import.meta.env.VITE_SERVER_URL,
    origin: string = window.location.origin
): string {
    return new URL(OWNER_KAKAO_PATH, serverUrl || origin).href
}
