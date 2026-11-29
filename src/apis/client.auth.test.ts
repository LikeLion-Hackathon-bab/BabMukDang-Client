// 인증 갱신 경합 회귀 시험. 실행: npm run test:auth
// Spring(/api/v1/auth/refresh)의 refresh 토큰 회전을 흉내 낸 가짜 서버를 axios adapter로 붙이고,
// 브라우저 새로고침은 모듈을 다시 불러오고(localStorage 유지) 진행 중 응답을 버리는 것으로 흉내 낸다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type {
    AxiosAdapter,
    AxiosResponse,
    InternalAxiosRequestConfig
} from 'axios'
import { writeFileSync } from 'node:fs'

const N = Number(process.env.AUTH_RACE_N ?? 40)
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

function b64url(obj: object) {
    return btoa(JSON.stringify(obj))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
}

// legacyBody: 옛 Spring처럼 응답 본문에도 refreshToken을 넣는다(보안 S2 이전). 기본은 쿠키에만.
type ServerOpts = { accessTtlMs: number; graceMs: number; legacyBody?: boolean }

class FakeSpring {
    seq = 0
    current: string
    previous: string | null = null
    previousValidUntil = 0
    jar: string // 브라우저 쿠키 저장소(refreshToken)
    gen = 0 // 페이지 세대. 새로고침 시 증가하며 이전 세대의 응답은 버려진다.
    refreshCalls = 0
    refreshRejected = 0
    rejected = new Set<string>() // 서버가 거절할 접근 토큰
    constructor(public opts: ServerOpts) {
        this.current = this.newRefresh()
        this.jar = this.current
    }
    newRefresh() {
        return `r.${++this.seq}`
    }
    access(ttlMs = this.opts.accessTtlMs, now = Date.now()) {
        const iat = Math.floor(now / 1000)
        const exp = Math.floor((now + ttlMs) / 1000)
        return `${b64url({ alg: 'HS256' })}.${b64url({ sub: '2', iat, exp, n: ++this.seq })}.sig`
    }
    expiredAccess() {
        return this.access(-5000, Date.now() - 10_000)
    }
    validAccess(token?: string) {
        if (!token || this.rejected.has(token)) return false
        try {
            const p = JSON.parse(
                atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))
            )
            return p.exp * 1000 > Date.now()
        } catch {
            return false
        }
    }
    reload() {
        this.gen++
    }
    adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
        const gen = this.gen
        const url = config.url ?? ''
        const respond = (status: number, data: unknown): AxiosResponse => {
            const response = {
                data,
                status,
                statusText: '',
                headers: {},
                config,
                request: {}
            }
            if (status >= 200 && status < 300) return response
            const err = Object.assign(new Error(`status ${status}`), {
                isAxiosError: true,
                config,
                response
            })
            throw err
        }
        const deliver = async () => {
            if (gen !== this.gen) await new Promise(() => {}) // 새로고침으로 버려진 응답
        }
        if (url.endsWith('/auth/refresh')) {
            this.refreshCalls++
            const presented = this.jar
            const lat = rand(10, 40)
            await sleep(lat / 2) // 요청 도착
            const ok =
                presented === this.current ||
                (presented === this.previous &&
                    Date.now() < this.previousValidUntil)
            if (!ok) {
                this.refreshRejected++
                await sleep(lat / 2)
                await deliver()
                return respond(401, {
                    code: 401,
                    message: '토큰이 일치하지 않습니다'
                })
            }
            // 커밋(회전): 응답 전달 전에 DB는 이미 바뀐다.
            const next = this.newRefresh()
            this.previous = this.current
            this.previousValidUntil = Date.now() + this.opts.graceMs
            this.current = next
            const accessToken = this.access()
            await sleep(lat / 2)
            await deliver()
            this.jar = next // Set-Cookie는 응답을 받았을 때만 적용
            return respond(200, {
                code: 200,
                message: 'ok',
                data: {
                    accessToken,
                    ...(this.opts.legacyBody ? { refreshToken: next } : {}),
                    accessTokenMaxAge: this.opts.accessTtlMs
                }
            })
        }
        const auth = String(config.headers?.Authorization ?? '')
        const token = auth.startsWith('Bearer ') ? auth.slice(7) : undefined
        await sleep(Number(config.headers?.['X-Latency'] ?? rand(5, 50)))
        await deliver()
        if (!this.validAccess(token)) return respond(401, { code: 401 })
        return respond(200, { code: 200, data: [] })
    }
}

type Page = {
    client: typeof import('./client').client
    refresh: () => Promise<unknown>
    expired: () => boolean
}

async function loadPage(server: FakeSpring): Promise<Page> {
    vi.resetModules()
    const axios = (await import('axios')).default
    axios.defaults.adapter = server.adapter
    const mod = await import('./client')
    const auth = await import('./auth')
    mod.client.defaults.adapter = server.adapter
    let expired = false
    const m = mod as unknown as {
        setSessionExpiredHandler?: (h: () => void) => void
    }
    m.setSessionExpiredHandler?.(() => {
        expired = true
    })
    return { client: mod.client, refresh: auth.refresh, expired: () => expired }
}

// legacyRefresh: 보안 S2 이전 Client(version 0)가 남긴 refreshToken
function persistToken(accessToken: string | null, legacyRefresh?: string) {
    localStorage.setItem(
        'auth-storage',
        JSON.stringify({
            state: {
                accessToken,
                ...(legacyRefresh ? { refreshToken: legacyRefresh } : {}),
                username: 'b',
                userId: '2',
                profile: {
                    profileImageUrl: null,
                    userName: 'b',
                    bio: null,
                    meetingCount: 0
                }
            },
            version: legacyRefresh ? 0 : 1
        })
    )
}

const LISTS = [
    '/api/v1/friends',
    '/api/v1/meetings',
    '/api/v1/invitations',
    '/api/v1/members/me'
]
type Outcome = 'ok' | 'stuck401' | 'loggedOut'

async function loadLists(page: Page): Promise<Outcome> {
    const results = await Promise.allSettled(LISTS.map(u => page.client.get(u)))
    if (results.every(r => r.status === 'fulfilled')) return 'ok'
    return page.expired() ? 'loggedOut' : 'stuck401'
}

const stats: Record<string, unknown> = {}

beforeEach(() => localStorage.clear())
afterEach(() => {
    if (process.env.AUTH_STATS_OUT)
        writeFileSync(
            process.env.AUTH_STATS_OUT,
            JSON.stringify(stats, null, 2)
        )
})

describe('토큰 만료 직후 새로고침 + 동시 목록 조회', () => {
    it('A. 만료 토큰 복원 후 동시 4건: 모두 성공하고 갱신은 1회', async () => {
        const counts = {
            ok: 0,
            fail: 0,
            refreshCallsTotal: 0,
            multiRefreshRuns: 0
        }
        for (let i = 0; i < N; i++) {
            const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
            persistToken(server.expiredAccess())
            const page = await loadPage(server)
            const outcome = await loadLists(page)
            if (outcome === 'ok') counts.ok++
            else counts.fail++
            counts.refreshCallsTotal += server.refreshCalls
            if (server.refreshCalls > 1) counts.multiRefreshRuns++
        }
        stats.A = counts
        expect(counts.fail).toBe(0)
        expect(counts.multiRefreshRuns).toBe(0)
    })

    it('B. 늦게 도착한 401: 이미 갱신된 토큰으로 재시도하고 다시 갱신하지 않는다', async () => {
        const counts = { ok: 0, fail: 0, multiRefreshRuns: 0 }
        for (let i = 0; i < N; i++) {
            const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
            // 아직 유효해 보이지만 서버에서는 거절되는 토큰(예: 서버 시계가 앞섬)
            persistToken(server.access(20_000))
            server.rejected.add(
                JSON.parse(localStorage.getItem('auth-storage')!).state
                    .accessToken
            )
            const page = await loadPage(server)
            const slow = page.client.get('/api/v1/friends', {
                headers: { 'X-Latency': '120' }
            })
            const fast = page.client.get('/api/v1/meetings', {
                headers: { 'X-Latency': '5' }
            })
            const r = await Promise.allSettled([slow, fast])
            if (r.every(x => x.status === 'fulfilled')) counts.ok++
            else counts.fail++
            if (server.refreshCalls > 1) counts.multiRefreshRuns++
        }
        stats.B = counts
        expect(counts.fail).toBe(0)
        expect(counts.multiRefreshRuns).toBe(0)
    })

    it('C. 갱신 요청이 진행 중일 때 새로고침(엄격 회전): 401이 화면에 남지 않는다', async () => {
        const counts: Record<Outcome, number> = {
            ok: 0,
            stuck401: 0,
            loggedOut: 0
        }
        let diverged = 0
        for (let i = 0; i < N; i++) {
            const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
            persistToken(server.expiredAccess())
            const first = await loadPage(server)
            void loadLists(first)
            await sleep(rand(0, 45)) // 갱신 왕복 중 임의 시점에 새로고침
            server.reload()
            const page = await loadPage(server)
            counts[await loadLists(page)]++
            if (server.refreshRejected > 0) diverged++
        }
        stats.C = { ...counts, staleCookieRejected: diverged }
        expect(counts.stuck401).toBe(0)
    })

    it('D. 같은 조건 + Spring 유예(30초) 적용: 모두 성공', async () => {
        const counts: Record<Outcome, number> = {
            ok: 0,
            stuck401: 0,
            loggedOut: 0
        }
        let diverged = 0
        for (let i = 0; i < N; i++) {
            const server = new FakeSpring({
                accessTtlMs: 20_000,
                graceMs: 30_000
            })
            persistToken(server.expiredAccess())
            const first = await loadPage(server)
            void loadLists(first)
            await sleep(rand(0, 45))
            server.reload()
            const page = await loadPage(server)
            counts[await loadLists(page)]++
            if (server.refreshRejected > 0) diverged++
        }
        stats.D = { ...counts, staleCookieRejected: diverged }
        expect(counts.stuck401 + counts.loggedOut).toBe(0)
    })

    it('E. 갱신이 네트워크 오류로 실패하면 로그아웃하지 않는다', async () => {
        const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
        persistToken(server.expiredAccess())
        const page = await loadPage(server)
        const orig = server.adapter
        const axios = (await import('axios')).default
        axios.defaults.adapter = async config => {
            if (config.url?.endsWith('/auth/refresh'))
                throw new Error('Network Error')
            return orig(config)
        }
        await Promise.allSettled([page.client.get('/api/v1/friends')])
        const persisted = JSON.parse(
            localStorage.getItem('auth-storage')!
        ).state
        stats.E = {
            expired: page.expired(),
            tokenKept: !!persisted.accessToken
        }
        expect(page.expired()).toBe(false)
        expect(persisted.accessToken).not.toBeNull()
    })

    it('F. 보안 S2: refresh 토큰을 저장하지도 읽지도 않는다', async () => {
        // 옛 서버가 본문에 refreshToken을 주고, 옛 Client가 localStorage에 남겨 둔 경우
        const server = new FakeSpring({
            accessTtlMs: 20_000,
            graceMs: 0,
            legacyBody: true
        })
        persistToken(server.expiredAccess(), 'r.legacy')
        const page = await loadPage(server)
        const { useAuthStore } = await import('@/store')
        expect(
            (useAuthStore.getState() as unknown as Record<string, unknown>)
                .refreshToken
        ).toBeUndefined()
        expect(await loadLists(page)).toBe('ok')
        const raw = localStorage.getItem('auth-storage')!
        stats.F = {
            refreshCalls: server.refreshCalls,
            storedRefresh: raw.includes('refreshToken')
        }
        expect(server.refreshCalls).toBe(1)
        expect(raw).not.toContain('refreshToken')
        expect(raw).not.toContain('r.legacy')
    })

    it('G. 접근 토큰이 없어도 쿠키로 갱신해 로그인 상태를 되살리고, 거절되면 그때만 로그아웃', async () => {
        const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
        persistToken(null)
        const page = await loadPage(server)
        const { restoreSession } = await import('./client')
        const token = await restoreSession()
        expect(server.validAccess(token)).toBe(true)
        expect(page.expired()).toBe(false)

        const noCookie = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
        noCookie.jar = 'r.gone'
        persistToken(null)
        const page2 = await loadPage(noCookie)
        const mod = await import('./client')
        await expect(mod.restoreSession()).rejects.toBeTruthy()
        stats.G = { restored: true, expiredWithoutCookie: page2.expired() }
        expect(page2.expired()).toBe(true)
    })

    it('H. 갱신이 확정 실패한 뒤에는 다시 로그인할 때까지 갱신을 더 보내지 않는다', async () => {
        const server = new FakeSpring({ accessTtlMs: 20_000, graceMs: 0 })
        server.jar = 'r.revoked'
        persistToken(server.expiredAccess())
        const page = await loadPage(server)
        // 첫 묶음: 선제 갱신 1회 → 401 → 세션 종료
        await loadLists(page)
        expect(page.expired()).toBe(true)
        const afterFirst = server.refreshCalls
        expect(afterFirst).toBe(1)
        // 종료 뒤 화면에 남은 요청(토큰 없음)이 401 을 받아도 갱신하지 않는다
        await loadLists(page)
        const { restoreSession } = await import('./client')
        await expect(restoreSession()).rejects.toBeTruthy()
        stats.H = { refreshCalls: server.refreshCalls }
        expect(server.refreshCalls).toBe(afterFirst)
        // 다시 로그인(새 토큰)하면 갱신이 다시 가능하다
        const { useAuthStore } = await import('@/store')
        server.jar = server.current
        useAuthStore.getState().setTokens({ accessToken: server.access() })
        await expect(restoreSession()).resolves.toBeTruthy()
        expect(server.refreshCalls).toBe(afterFirst + 1)
    })
})
