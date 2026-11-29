// 카카오 로그인 시작 주소(재인증). 탈퇴·내 정보 내려받기가 같이 쓴다.
export function kakaoLoginUrl() {
    return new URL(
        '/oauth2/authorization/kakao',
        import.meta.env.VITE_SERVER_URL || window.location.origin
    ).href
}
