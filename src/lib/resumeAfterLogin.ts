// 다시 로그인한 뒤 돌아갈 화면(탈퇴 전 재인증 등). 카카오 로그인은 앱 첫 화면으로 돌아오므로 경로를 잠깐 맡겨 둔다.
// 15분이 지나면 버린다(오래된 값이 엉뚱한 때에 화면을 옮기지 않게). 앱 안 경로(/로 시작, //는 아님)만 받는다.
const KEY = 'bmd.resumeAfterLogin'
const TTL_MS = 15 * 60 * 1000

export function rememberResumePath(path: string, now = Date.now()) {
    try {
        sessionStorage.setItem(KEY, JSON.stringify({ path, at: now }))
    } catch {
        // 저장소를 못 쓰면 첫 화면으로 돌아올 뿐이다
    }
}

export function takeResumePath(now = Date.now()): string | null {
    try {
        const raw = sessionStorage.getItem(KEY)
        if (!raw) return null
        sessionStorage.removeItem(KEY)
        const { path, at } = JSON.parse(raw) as { path?: unknown; at?: unknown }
        if (typeof path !== 'string' || typeof at !== 'number') return null
        if (now - at > TTL_MS || now < at) return null
        if (!path.startsWith('/') || path.startsWith('//')) return null
        return path
    } catch {
        return null
    }
}

/** 로그아웃·탈퇴 때 지운다(다음 로그인에서 엉뚱한 화면으로 가지 않게). */
export function clearResumePath() {
    try {
        sessionStorage.removeItem(KEY)
    } catch {
        // 무시
    }
}
