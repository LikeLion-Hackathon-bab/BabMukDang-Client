// 다시 로그인한 뒤 돌아갈 화면(탈퇴 전 재인증 등). 카카오 로그인은 앱 첫 화면으로 돌아오므로 경로를 잠깐 맡겨 둔다.
// 15분이 지나면 버린다(오래된 값이 엉뚱한 때에 화면을 옮기지 않게). 앱 안 경로(/로 시작, //는 아님)만 받는다.
import { isRegisterPath } from './onboardingGuard'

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
        return isSafeResumePath(path) ? path : null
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

/**
 * 같은 출처의 앱 안 경로인가(오픈 리다이렉트 방지, FL-02).
 * - '/'로 시작하고 '//'·'/\\'(브라우저가 다른 주소로 읽는 꼴)로 시작하지 않는다.
 * - 제어 문자가 없다. 해석한 주소의 출처가 지금 출처와 같다.
 */
export function isSafeResumePath(path: string): boolean {
    if (!path.startsWith('/') || /^\/[/\\]/.test(path)) return false
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(path)) return false
    try {
        const base =
            typeof window !== 'undefined' && window.location?.origin
                ? window.location.origin
                : 'http://app.invalid'
        return new URL(path, base).origin === base
    } catch {
        return false
    }
}

/**
 * 로그인이 필요해 로그인 화면으로 보내기 직전에 부른다. 로그인하고 오면 이 화면으로 돌아간다(FL-02).
 * 첫 화면('/')·로그인·가입·약관 화면은 맡기지 않는다(돌아갈 이유가 없거나 돌다가 갇힌다).
 */
export function rememberResumeFrom(
    pathname: string,
    search = '',
    now = Date.now()
) {
    const p = pathname.replace(/\/+$/, '') || '/'
    if (p === '/' || isRegisterPath(p)) return
    const path = pathname + search
    if (!isSafeResumePath(path)) return
    rememberResumePath(path, now)
}
