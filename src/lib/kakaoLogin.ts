// 카카오 로그인으로 넘어가기 전 정리.
// 로그인한 채로 다른 카카오 계정으로 들어오면 쿠키만 새 계정으로 바뀌고,
// 이 브라우저에 남은 이전 계정의 토큰·이름·푸시 등록이 그대로 쓰였다(G1-03).
type Deps = {
    /** 이전 계정 이름으로 등록된 이 브라우저의 푸시 토큰을 서버에서 지운다 */
    unregisterPush: () => Promise<void>
    /** 이 브라우저에 저장된 로그인 정보를 지운다 */
    clearSession: () => void
    go: (url: string) => void
}

export const startKakaoLogin = async (url: string, deps: Deps) => {
    try {
        // 이전 계정의 토큰이 살아 있을 때만 지울 수 있어 먼저 한다. 실패해도 로그인은 진행한다.
        await deps.unregisterPush()
    } catch {
        // 최선 노력
    }
    deps.clearSession()
    deps.go(url)
}
