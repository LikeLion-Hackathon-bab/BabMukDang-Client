import { useAuthStore } from '@/store'
import { MEMBER_SUSPENDED_NOTICE } from '@/lib/sessionNotice'
import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { BaseResponse, TokenResponse } from './dto'
import { skipLeaveWarning } from '@/lib/leaveWarning'
import { rememberResumeFrom } from '@/lib/resumeAfterLogin'
import { opensWithoutLogin } from '@/lib/inviteLanding'
import {
    SUSPENDED_PATH,
    appealTokenFrom,
    clearAppealToken,
    rememberAppealToken
} from '@/lib/appealToken'
import { isTimeoutError, REQUEST_TIMEOUT_MS } from './timeouts'

export const client = axios.create({
    baseURL: import.meta.env.VITE_SERVER_URL,
    withCredentials: true
})

export { REQUEST_TIMEOUT_MS, isTimeoutError }

function defaultTimeoutFor(method?: string) {
    const m = (method ?? 'get').toLowerCase()
    return m === 'get' || m === 'head' || m === 'options'
        ? REQUEST_TIMEOUT_MS.read
        : REQUEST_TIMEOUT_MS.write
}

type AuthRequestConfig = InternalAxiosRequestConfig & {
    _retry?: boolean
    _sentToken?: string | null
    /** 탈퇴 요청처럼, 탈퇴한 계정(401 MEMBER_WITHDRAWN)을 화면이 직접 처리하는 요청 */
    handlesWithdrawn?: boolean
}

declare module 'axios' {
    interface AxiosRequestConfig {
        handlesWithdrawn?: boolean
    }
}

const REFRESH_PATH = '/auth/refresh'
const MAX_EXPIRY_SKEW_MS = 5_000

// 갱신 요청은 탭 안에서 하나만 보낸다. Spring은 refresh 토큰을 회전하므로
// 같은 쿠키로 두 번 보내면 늦게 끝난 쪽이 DB와 쿠키를 어긋나게 만들 수 있다.
let refreshPromise: Promise<BaseResponse<TokenResponse>> | null = null
// 받은 토큰이 받자마자 만료로 보이면 기기 시계가 어긋난 것이므로 선제 갱신을 끈다.
let proactiveRefreshDisabled = false
// 갱신이 확정적으로 실패해 세션을 끝냈으면, 다시 로그인해 새 접근 토큰이 들어올 때까지 갱신을 시도하지 않는다.
// 대기 중이던 요청이 토큰 없이 나가 401 → 또 갱신하던 반복을 막는다(검증 11 항목 1).
let sessionEnded = false
useAuthStore.subscribe(state => {
    if (state.accessToken) {
        sessionEnded = false
        clearPendingServerLogout()
        // 로그인됐다: 앞서 이 탭에 남은(다른 계정일 수 있는) 정지 이의 제기 토큰은 지운다
        clearAppealToken()
    }
})

/*
 * 망 오류로 서버 로그아웃을 못 한 채 이 기기에서만 로그아웃한 경우(ST-10).
 * refresh 쿠키(HttpOnly)는 지울 수 없어 남는다. 표시를 남겨 다음에 앱을 열 때 조용히 다시 로그인되지 않게 하고,
 * 연결되면 서버 로그아웃을 다시 보낸다. 다시 로그인하면(새 접근 토큰) 표시를 지운다.
 */
const PENDING_LOGOUT_KEY = 'bmd-pending-logout'
const LOGOUT_PATH = '/auth/logout'

export function hasPendingServerLogout(): boolean {
    try {
        return localStorage.getItem(PENDING_LOGOUT_KEY) === '1'
    } catch {
        return false
    }
}

export function markPendingServerLogout() {
    try {
        localStorage.setItem(PENDING_LOGOUT_KEY, '1')
    } catch {
        // 저장소를 못 쓰면 표시도 못 남긴다
    }
}

export function clearPendingServerLogout() {
    try {
        localStorage.removeItem(PENDING_LOGOUT_KEY)
    } catch {
        // 지울 것도 없다
    }
}

let pendingLogoutFlush: Promise<void> | null = null

/** 남은 서버 로그아웃을 한 번 보낸다. 서버가 받으면(2xx) 표시를 지운다. 실패하면 다음 기회에 다시 한다. */
export function flushPendingServerLogout(): Promise<void> {
    if (!hasPendingServerLogout()) return Promise.resolve()
    if (!pendingLogoutFlush) {
        pendingLogoutFlush = axios
            .post(`${import.meta.env.VITE_BASE_API_URL}${LOGOUT_PATH}`, null, {
                withCredentials: true,
                timeout: REQUEST_TIMEOUT_MS.refresh
            })
            .then(() => {
                if (!useAuthStore.getState().accessToken)
                    clearPendingServerLogout()
            })
            .catch(() => {})
            .finally(() => {
                pendingLogoutFlush = null
            })
    }
    return pendingLogoutFlush
}

if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
        void flushPendingServerLogout()
    })
}

function sessionEndedError() {
    return new AxiosError(
        '세션이 끝나 다시 로그인해야 합니다.',
        'ERR_SESSION_ENDED'
    )
}

export const SESSION_EXPIRED_NOTICE =
    '로그인이 만료됐어요. 다시 로그인해 주세요.'
// 운영 정책으로 정지된 계정(Spring 403 MEMBER_SUSPENDED). 모든 API 와 갱신이 403 이라 화면마다 실패만 보였다(A-API-1)
export { MEMBER_SUSPENDED_NOTICE }
// 토큰을 가진 채 쓰다가 갱신이 거절됐는지. 처음 온 사람(토큰 없음)에게는 만료 안내를 띄우지 않는다.
let hadSessionWhenExpired = false

function defaultSessionExpiredHandler(notice: string = SESSION_EXPIRED_NOTICE) {
    if (typeof window === 'undefined') return
    if (window.location.pathname.startsWith('/login')) return
    // 약관 보기(/terms, /terms/SERVICE)와 초대 링크 도착 화면(/invite, A-08)은 로그인 없이 연다.
    // 공유 링크로 들어와도 로그인으로 보내지 않는다. 초대 화면에는 카카오 시작 버튼이 있다.
    if (opensWithoutLogin(window.location.pathname)) return
    skipLeaveWarning()
    // 정지된 계정은 정지 안내 화면으로 보낸다. 그 화면에서 이의 제기를 보낼 수 있다(C-UX14).
    // 다시 로그인해도 쓸 수 없으므로 돌아갈 화면은 남기지 않는다.
    if (notice === MEMBER_SUSPENDED_NOTICE) {
        window.location.replace(SUSPENDED_PATH)
        return
    }
    rememberResumeFrom(window.location.pathname, window.location.search) // FL-02
    // 정지 안내는 토큰 없이 들어온 경우(다시 카카오 로그인 → 갱신 403)에도 보인다
    if (!hadSessionWhenExpired && notice === SESSION_EXPIRED_NOTICE) {
        window.location.replace('/login')
        return
    }
    // 쓰던 중에 로그인이 풀린 사람에게는 왜 로그인 화면인지 알린다(C-AX1).
    // 로그인 화면은 location.state.notice 를 읽는다(CE-34). React Router 는 history.state.usr 를 state 로 쓰고,
    // 새로 불러와도 같은 기록의 state 는 남는다. 그래서 주소와 state 를 바꾼 뒤 새로 불러온다(location.replace 와 같은 기록 한 칸).
    window.history.replaceState(
        {
            usr: { notice },
            key: 'expired',
            idx: (window.history.state as { idx?: number } | null)?.idx ?? 0
        },
        '',
        '/login'
    )
    window.location.reload()
}

let sessionExpiredHandler: (notice?: string) => void =
    defaultSessionExpiredHandler

/** 갱신이 확정적으로 실패했을 때(쿠키 없음·무효) 호출할 동작을 바꾼다. 시험용. */
export function setSessionExpiredHandler(
    handler: ((notice?: string) => void) | null
) {
    sessionExpiredHandler = handler ?? defaultSessionExpiredHandler
}

function isRefreshRequest(url?: string) {
    return !!url && url.endsWith(REFRESH_PATH)
}

function decodeClaims(token: string): { exp?: number; iat?: number } | null {
    const part = token.split('.')[1]
    if (!part) return null
    try {
        const base64 = part.replace(/-/g, '+').replace(/_/g, '/')
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
        return JSON.parse(atob(padded))
    } catch {
        return null
    }
}

/** 토큰의 회원 id(sub). 해석할 수 없으면 null. */
export function tokenSubject(token: string | null | undefined): string | null {
    if (!token) return null
    const sub = (decodeClaims(token) as { sub?: unknown } | null)?.sub
    return sub === undefined || sub === null ? null : String(sub)
}

/**
 * 다른 탭에서 다른 계정으로 로그인하면 refresh 쿠키가 그 계정 것으로 바뀐다.
 * 이 탭이 갱신하면 새 계정 토큰을 받는데, 화면과 저장된 userId·이름은 이전 계정 그대로 남는다(검증 auth-r2 X1).
 * 계정이 바뀐 것을 알면 이전 계정 정보를 지우고 페이지를 다시 불러 새 계정으로 맞춘다.
 */
function onAccountChanged(accessToken: string) {
    // logout() 뒤 setTokens()로 나누면 빈 토큰이 한 번 저장되어 다른 탭이 로그아웃으로 오해한다.
    useAuthStore.getState().switchAccount(accessToken)
    accountChangedHandler()
}

function defaultAccountChangedHandler() {
    if (typeof window === 'undefined') return
    skipLeaveWarning()
    window.location.replace('/')
}

let accountChangedHandler: () => void = defaultAccountChangedHandler

/** 갱신 결과 다른 계정 토큰을 받았을 때의 동작을 바꾼다. 시험용. */
export function setAccountChangedHandler(handler: (() => void) | null) {
    accountChangedHandler = handler ?? defaultAccountChangedHandler
}

const AUTH_STORAGE_KEY = 'auth-storage'

/**
 * 다른 탭이 로그아웃하거나 다른 계정으로 로그인하면 localStorage의 auth-storage가 바뀐다.
 * 이 탭은 메모리에 이전 토큰을 들고 있어 만료 전까지 이전 계정으로 계속 동작했다. 바로 맞춘다.
 * 같은 계정의 토큰 갱신(sub 동일)은 무시한다.
 */
export function handleAuthStorageChange(newValue: string | null) {
    const mine = useAuthStore.getState().accessToken
    if (!mine) return
    let next: string | null = null
    try {
        next = newValue
            ? (JSON.parse(newValue)?.state?.accessToken ?? null)
            : null
    } catch {
        return
    }
    if (!next) {
        // 다른 탭에서 로그아웃
        sessionEnded = true
        useAuthStore.getState().logout()
        sessionExpiredHandler()
        return
    }
    const mySubject = tokenSubject(mine)
    const nextSubject = tokenSubject(next)
    if (mySubject && nextSubject && mySubject !== nextSubject) {
        onAccountChanged(next)
    }
}

if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => {
        if (
            event.key === AUTH_STORAGE_KEY &&
            event.storageArea === localStorage
        )
            handleAuthStorageChange(event.newValue)
        else if (event.key === null) handleAuthStorageChange(null) // localStorage.clear()
    })
}

/** 접근 토큰이 이미 만료됐거나 곧 만료되면 true. 해석할 수 없으면 false. */
export function isTokenExpiring(token: string, now = Date.now()): boolean {
    const claims = decodeClaims(token)
    if (!claims || typeof claims.exp !== 'number') return false
    const expMs = claims.exp * 1000
    const lifetimeMs =
        typeof claims.iat === 'number' ? expMs - claims.iat * 1000 : 0
    const skew = Math.min(
        MAX_EXPIRY_SKEW_MS,
        lifetimeMs > 0 ? lifetimeMs / 10 : 0
    )
    return now >= expMs - skew
}

function isDefinitiveRefreshFailure(error: unknown) {
    const status = (error as AxiosError)?.response?.status
    return status === 400 || status === 401 || status === 403
}

// 서버가 이 계정의 푸시 토큰을 지웠다고 알린 응답(모든 기기 로그아웃 REQUEST_015, 탈퇴)을 받았는지
let serverDroppedPushTokens = false

function expireSession(notice?: string) {
    sessionEnded = true
    // 서버가 푸시 토큰까지 지운 경우(다른 기기에서 모든 기기 로그아웃, 탈퇴)에만 이 브라우저의
    // 기억값(push.ts PUSH_TOKEN_KEY)을 지운다. 남기면 다음 로그인에서 알림이 켜진 것처럼 보인다.
    // refresh 쿠키가 그냥 만료된 경우는 서버 행이 남아 있어 기억값도 둔다. 다음 로그아웃이 그 행을 지울 수 있게.
    // push.ts 가 이 파일을 불러서 여기서는 키 이름을 직접 쓴다.
    if (serverDroppedPushTokens) {
        try {
            localStorage.removeItem('bmd-push-token')
        } catch {
            // 저장소를 못 쓰면 지울 것도 없다
        }
    }
    hadSessionWhenExpired = Boolean(useAuthStore.getState().accessToken)
    useAuthStore.getState().logout()
    sessionExpiredHandler(notice)
}

const isSuspended = (error: unknown) => {
    const res = (error as AxiosError | undefined)?.response
    return (
        res?.status === 403 &&
        (res.data as { code?: string } | undefined)?.code === 'MEMBER_SUSPENDED'
    )
}

// 탭 사이 갱신 잠금 이름(C-BV1). 같은 출처의 모든 탭이 같이 쓴다.
const REFRESH_LOCK = 'bmd-auth-refresh'
// 잠금을 이만큼 기다려도 못 받으면(다른 탭이 멈춤) 잠금 없이 갱신한다. 갱신 시간 제한보다 조금 길게.
const REFRESH_LOCK_WAIT_MS = REQUEST_TIMEOUT_MS.refresh + 2_000

/**
 * 탭 사이에서도 갱신을 한 번에 하나만 한다(C-BV1).
 * refreshPromise 는 탭 안에서만 하나다. 탭이 둘이면 같은 refresh 쿠키로 동시에 갱신해,
 * 늦게 처리된 쪽이 회전 전 토큰(두 번 전 토큰)이 되어 401 을 받았다. 그 탭이 로그아웃하면 저장소가 비면서 다른 탭도 끝났다.
 * Web Locks(Chrome 69·Safari 15.4·Firefox 96·삼성 인터넷 10 이상)가 없으면 잠금 없이 전처럼 보낸다.
 */
function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
    const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
    if (!locks?.request) return task()
    const controller =
        typeof AbortController === 'undefined'
            ? undefined
            : new AbortController()
    let started = false
    const timer = setTimeout(() => controller?.abort(), REFRESH_LOCK_WAIT_MS)
    // 콜백이 돌려준 Promise 가 끝날 때까지 잠금을 쥐고, 그 결과로 끝난다
    const locked = locks.request(
        REFRESH_LOCK,
        { signal: controller?.signal },
        () => {
            started = true
            clearTimeout(timer)
            return task()
        }
    ) as Promise<T>
    return locked.catch(error => {
        clearTimeout(timer)
        // 잠금을 받기 전에 실패(기다림 시간 초과 등)했으면 잠금 없이 한다
        if (!started) return task()
        throw error
    })
}

/** 다른 탭이 저장한 접근 토큰(zustand persist 가 localStorage 에 쓴 값) */
function storedAccessToken(): string | null {
    try {
        const raw = localStorage.getItem(AUTH_STORAGE_KEY)
        return raw ? (JSON.parse(raw)?.state?.accessToken ?? null) : null
    } catch {
        return null
    }
}

/**
 * 이 탭이 갱신을 시작한 뒤 다른 탭이 먼저 갱신해 저장한 토큰. 없으면 null.
 * 시작할 때 들고 있던 토큰과 달라야 하고, 만료되지 않았고, 같은 계정이어야 한다.
 * 다른 계정 토큰은 받지 않는다. 계정 전환은 storage 이벤트(handleAuthStorageChange)가 맡는다.
 */
function tokenFromOtherTab(before: string | null): string | null {
    const stored = storedAccessToken()
    if (!stored || stored === before || isTokenExpiring(stored)) return null
    const mine = tokenSubject(before) ?? useAuthStore.getState().userId
    const theirs = tokenSubject(stored)
    if (!theirs || (mine && String(mine) !== theirs)) return null
    return stored
}

function adoptToken(accessToken: string): BaseResponse<TokenResponse> {
    useAuthStore.getState().setTokens({ accessToken })
    proactiveRefreshDisabled = isTokenExpiring(accessToken)
    return {
        code: 200,
        message: 'OK',
        data: { accessToken } as TokenResponse
    }
}

function requestRefresh(): Promise<BaseResponse<TokenResponse>> {
    return axios
        .post<BaseResponse<TokenResponse>>(
            `${import.meta.env.VITE_BASE_API_URL}${REFRESH_PATH}`,
            null,
            // 갱신이 멈추면 기다리던 요청이 모두 함께 멈춘다. 시간이 지나면 실패로 풀어
            // 기다리던 요청도 같은 오류로 끝나게 한다. 시간 초과는 확정 실패가 아니라 토큰은 둔다.
            { withCredentials: true, timeout: REQUEST_TIMEOUT_MS.refresh }
        )
        .then(({ data }) => {
            // 보안 S2: 본문에 refreshToken이 와도(옛 서버) 무시한다. 쿠키만 쓴다.
            const accessToken = data?.data?.accessToken
            // 200인데 토큰이 없으면 저장된 토큰을 undefined로 덮지 않고 실패로 처리한다.
            if (!accessToken)
                throw new Error('refresh 응답에 accessToken이 없습니다.')
            const before = useAuthStore.getState()
            const prevSubject =
                tokenSubject(before.accessToken) ?? before.userId
            const nextSubject = tokenSubject(accessToken)
            if (
                prevSubject &&
                nextSubject &&
                String(prevSubject) !== nextSubject
            ) {
                onAccountChanged(accessToken)
                return data
            }
            useAuthStore.getState().setTokens({ accessToken })
            proactiveRefreshDisabled = isTokenExpiring(accessToken)
            return data
        })
}

/**
 * refresh 쿠키로 새 토큰을 받는다. 동시에 여러 곳에서 불러도 요청은 하나만 나간다(탭 사이도, C-BV1).
 * 서버가 갱신을 거절했을 때만 로그아웃하고, 네트워크 오류는 토큰을 지우지 않는다.
 */
export function refreshTokens(): Promise<BaseResponse<TokenResponse>> {
    if (sessionEnded && !refreshPromise)
        return Promise.reject(sessionEndedError())
    if (hasPendingServerLogout() && !useAuthStore.getState().accessToken) {
        // 이 기기에서 로그아웃했지만 서버에 아직 알리지 못했다. refresh 쿠키로 조용히 다시 로그인하지 않는다.
        void flushPendingServerLogout()
        return Promise.reject(sessionEndedError())
    }
    if (!refreshPromise) {
        const before = useAuthStore.getState().accessToken
        refreshPromise = withRefreshLock(() => {
            // 잠금을 기다리는 사이 이 탭이 로그아웃했으면(다른 탭 로그아웃 포함) 보내지 않는다.
            // 서버 로그아웃이 실패해 쿠키가 남아 있으면 다시 로그인되고 로그아웃 표시까지 지워진다.
            if (
                sessionEnded ||
                (before && !useAuthStore.getState().accessToken)
            )
                return Promise.reject(sessionEndedError())
            // 잠금을 기다리는 사이 다른 탭이 이미 갱신했으면 그 토큰을 쓴다. 회전된 쿠키로 또 보내지 않는다.
            const fresh = tokenFromOtherTab(before)
            return fresh ? Promise.resolve(adoptToken(fresh)) : requestRefresh()
        })
            .catch(error => {
                if (isDefinitiveRefreshFailure(error)) {
                    // 잠금이 없는 브라우저: 다른 탭이 먼저 회전해 이 탭 쿠키가 낡았으면 401 이 온다.
                    // 브라우저 쿠키는 이미 새 것이고 다른 탭이 새 토큰을 저장했다. 로그아웃하지 않고 그 토큰을 쓴다.
                    const fresh = tokenFromOtherTab(before)
                    if (fresh) return adoptToken(fresh)
                    // 정지 회원의 갱신 응답에는 이의 제기 토큰이 온다(C-UX14). 서버가 기기 세션을 지워 다시 못 받는다
                    const appeal = isSuspended(error)
                        ? appealTokenFrom(
                              (error as AxiosError | undefined)?.response?.data
                          )
                        : null
                    if (appeal) rememberAppealToken(appeal)
                    expireSession(
                        isSuspended(error) ? MEMBER_SUSPENDED_NOTICE : undefined
                    )
                }
                throw error
            })
            .finally(() => {
                refreshPromise = null
            })
    }
    return refreshPromise
}

export function restoreSession(): Promise<string> {
    return refreshTokens().then(data => data.data.accessToken)
}

// JWT access_token을 Authorization 헤더에 자동으로 추가하는 인터셉터
client.interceptors.request.use(
    async (config: AuthRequestConfig) => {
        if (!config.timeout) config.timeout = defaultTimeoutFor(config.method)
        if (isRefreshRequest(config.url)) return config
        let { accessToken } = useAuthStore.getState()
        if (refreshPromise) {
            // 진행 중인 갱신이 있으면 낡은 토큰으로 보내지 않고 결과를 기다린다.
            await refreshPromise
            accessToken = useAuthStore.getState().accessToken
        } else if (
            accessToken &&
            !proactiveRefreshDisabled &&
            isTokenExpiring(accessToken)
        ) {
            // 새로고침으로 만료된 토큰이 복원된 경우: 요청을 401로 흩뿌리기 전에 한 번만 갱신한다.
            accessToken = await restoreSession()
        }
        if (accessToken) {
            config.headers.Authorization = `Bearer ${accessToken}`
        }
        config._sentToken = accessToken
        return config
    },
    error => Promise.reject(error)
)

client.interceptors.response.use(
    response => response,
    async error => {
        const request = error.config as AuthRequestConfig | undefined
        const code = (error.response?.data as { code?: string } | undefined)
            ?.code
        if (
            error.response?.status === 401 &&
            (code === 'REQUEST_015' || code === 'MEMBER_WITHDRAWN')
        )
            serverDroppedPushTokens = true
        // 탈퇴한 계정은 갱신해도 소용없다(서버가 기기 행을 지움). 갱신하지 않고 세션을 끝낸다.
        // 탈퇴 화면은 이 응답을 '탈퇴 완료'로 보므로 그대로 넘긴다.
        if (
            error.response?.status === 401 &&
            (error.response?.data as { code?: string } | undefined)?.code ===
                'MEMBER_WITHDRAWN'
        ) {
            if (!request?.handlesWithdrawn) expireSession()
            throw error
        }
        // 정지된 계정: 갱신해도 403 이다. 화면마다 실패를 보이지 않고 이유를 알리며 세션을 끝낸다
        if (isSuspended(error)) {
            if (!sessionEnded) expireSession(MEMBER_SUSPENDED_NOTICE)
            throw error
        }
        if (
            error.response?.status !== 401 ||
            !request ||
            request._retry ||
            isRefreshRequest(request.url) ||
            sessionEnded
        ) {
            throw error
        }
        request._retry = true
        const current = useAuthStore.getState().accessToken
        const alreadyRefreshed =
            !!current &&
            current !== request._sentToken &&
            !isTokenExpiring(current)
        // 이 요청이 낡은 토큰으로 나간 사이 다른 요청이 이미 갱신했다면 다시 갱신하지 않는다.
        if (!alreadyRefreshed) await restoreSession()
        return client(request)
    }
)
