// 정지된 회원의 이의 제기 토큰(C-UX14). 갱신(refresh)이 403 MEMBER_SUSPENDED 일 때 서버가 함께 준다.
// 30분짜리이고 이의 제기 API 에서만 쓸 수 있다. 탭을 닫으면 지워지게 sessionStorage 에 둔다.
// client.ts 와 이의 제기 화면이 같이 쓰므로 axios 에 기대지 않는 작은 파일로 둔다.

export const SUSPENDED_PATH = '/suspended'
const KEY = 'bmd-appeal-token'
// 서버 유효 시간(30분)보다 조금 짧게. 만료된 토큰으로 보내 401 을 받는 일을 줄인다.
const KEEP_MS = 25 * 60 * 1000

export const isSuspendedPath = (pathname: string) =>
    pathname.replace(/\/+$/, '') === SUSPENDED_PATH

/** 403 MEMBER_SUSPENDED 응답 본문에서 이의 제기 토큰을 꺼낸다 */
export function appealTokenFrom(data: unknown): string | null {
    const token = (data as { data?: { appealToken?: unknown } } | undefined)
        ?.data?.appealToken
    return typeof token === 'string' && token.length > 0 ? token : null
}

export function rememberAppealToken(token: string, now = Date.now()) {
    try {
        sessionStorage.setItem(KEY, JSON.stringify({ token, at: now }))
    } catch {
        // 저장소를 못 쓰면 화면이 갱신으로 다시 받는다
    }
}

export function storedAppealToken(now = Date.now()): string | null {
    try {
        const raw = sessionStorage.getItem(KEY)
        if (!raw) return null
        const { token, at } = JSON.parse(raw) as { token?: string; at?: number }
        if (typeof token !== 'string' || typeof at !== 'number') return null
        if (now - at > KEEP_MS || now < at) {
            sessionStorage.removeItem(KEY)
            return null
        }
        return token
    } catch {
        return null
    }
}

export function clearAppealToken() {
    try {
        sessionStorage.removeItem(KEY)
    } catch {
        // 지울 것도 없다
    }
}
