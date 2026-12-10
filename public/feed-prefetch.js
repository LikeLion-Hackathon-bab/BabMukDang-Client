// 홈 피드 첫 쪽을 앱 JS 보다 먼저 요청한다(C-PF8).
// 홈 첫 사진(LCP)은 HTML → 앱 JS 받기·실행 → 피드 API → 사진 순서로 늦게 시작했다.
// 앱 JS 를 받는 동안 피드를 같이 받아 두고, 앱(getHomeArticles)이 첫 쪽을 이 결과로 쓴다.
// CSP(script-src 'self') 때문에 인라인이 아닌 파일로 둔다. 빌드를 거치지 않으니 옛 문법으로 쓴다.
// 로그인한 홈('/')에서, 토큰이 넉넉히 남았을 때만 보낸다. 실패하거나 401 이면 앱이 평소대로 다시 요청한다(갱신 흐름 그대로).
;(function () {
    try {
        if (location.pathname !== '/') return
        var meta = document.querySelector('meta[name="bmd-api-base"]')
        var base = meta && meta.getAttribute('content')
        if (!base || base.charAt(0) === '%') return
        if (localStorage.getItem('bmd-pending-logout') === '1') return
        var raw = localStorage.getItem('auth-storage')
        var state = raw && JSON.parse(raw).state
        var token = state && state.accessToken
        if (!token) return
        var part = token.split('.')[1]
        if (!part) return
        var claims = JSON.parse(
            atob(part.replace(/-/g, '+').replace(/_/g, '/'))
        )
        // 곧 만료되면 앱이 갱신부터 한다. 보내 봐야 401 이다
        if (!claims.exp || claims.exp * 1000 - Date.now() < 60000) return
        var url = base + '/articles/home?page=0'
        window.__bmdFeedPrefetch = {
            url: url,
            token: token,
            at: Date.now(),
            promise: fetch(url, {
                headers: { Authorization: 'Bearer ' + token },
                credentials: 'include'
            })
                .then(function (r) {
                    return r.ok ? r.json() : null
                })
                .catch(function () {
                    return null
                })
        }
    } catch (e) {
        // 미리 받기는 덤이다. 실패하면 앱이 평소대로 받는다
    }
})()
