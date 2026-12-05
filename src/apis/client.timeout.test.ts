// 요청 시간 제한(FL-01)과 이 기기에서만 로그아웃(ST-10) 회귀 시험. 실행: npm run test:auth
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

type Seen = { method: string; url: string; timeout?: number }

// 실제 axios 처럼 config.timeout 이 지나면 ECONNABORTED 로 끝내는 가짜 서버.
// hang 에 걸린 경로는 응답하지 않는다(멈춘 망).
function fakeServer(
    seen: Seen[],
    opts: { hang?: RegExp; status?: (url: string) => number }
): AxiosAdapter {
    return (config: InternalAxiosRequestConfig) => {
        const url = config.url ?? ''
        seen.push({
            method: (config.method ?? 'get').toUpperCase(),
            url,
            timeout: config.timeout
        })
        return new Promise((resolve, reject) => {
            const fail = (status: number) =>
                reject(
                    Object.assign(new Error(`status ${status}`), {
                        isAxiosError: true,
                        config,
                        response: {
                            data: {},
                            status,
                            statusText: '',
                            headers: {},
                            config,
                            request: {}
                        }
                    })
                )
            if (opts.hang?.test(url)) {
                if (config.timeout)
                    setTimeout(
                        () =>
                            reject(
                                Object.assign(new Error('timeout'), {
                                    isAxiosError: true,
                                    code: 'ECONNABORTED',
                                    config
                                })
                            ),
                        config.timeout
                    )
                return
            }
            const status = opts.status?.(url) ?? 200
            if (status >= 400) return fail(status)
            resolve({
                data: { data: {} },
                status,
                statusText: '',
                headers: {},
                config,
                request: {}
            })
        })
    }
}

async function load(adapter: AxiosAdapter, token: string | null = 'a.b.c') {
    vi.resetModules()
    const axios = (await import('axios')).default
    axios.defaults.adapter = adapter
    const mod = await import('./client')
    const { useAuthStore } = await import('@/store')
    mod.client.defaults.adapter = adapter
    let expired = 0
    mod.setSessionExpiredHandler(() => {
        expired++
    })
    useAuthStore.setState({ accessToken: token } as never)
    return { mod, store: useAuthStore, expired: () => expired }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('요청 시간 제한(FL-01)', () => {
    it('읽기는 10초, 쓰기는 15초, 요청이 따로 준 값은 그대로 둔다', async () => {
        const seen: Seen[] = []
        const { mod } = await load(fakeServer(seen, {}))
        await mod.client.get('/meetings')
        await mod.client.post('/articles', {})
        await mod.client.get('/x', { timeout: 60_000 })
        expect(seen.map(s => s.timeout)).toEqual([10_000, 15_000, 60_000])
    })

    it('갱신이 멈추면 8초 뒤 기다리던 요청까지 모두 실패로 풀고 토큰은 남긴다', async () => {
        vi.useFakeTimers()
        const seen: Seen[] = []
        const { mod, store, expired } = await load(
            fakeServer(seen, {
                hang: /\/auth\/refresh$/,
                status: url => (url === '/meetings' ? 401 : 200)
            })
        )
        const first = mod.client.get('/meetings')
        const firstDone = first.catch(e => e)
        // 갱신이 진행되는 동안 다른 화면이 보낸 요청
        await vi.advanceTimersByTimeAsync(10)
        const second = mod.client.get('/articles/home').catch(e => e)
        await vi.advanceTimersByTimeAsync(7_000)
        let settled = false
        void second.then(() => (settled = true))
        await vi.advanceTimersByTimeAsync(0)
        expect(settled).toBe(false)
        await vi.advanceTimersByTimeAsync(1_100)
        expect(await firstDone).toMatchObject({ code: 'ECONNABORTED' })
        expect(await second).toMatchObject({ code: 'ECONNABORTED' })
        const refresh = seen.find(s => s.url.endsWith('/auth/refresh'))
        expect(refresh?.timeout).toBe(8_000)
        // 시간 초과는 확정 실패가 아니다. 로그인은 그대로.
        expect(store.getState().accessToken).toBe('a.b.c')
        expect(expired()).toBe(0)
        // 기다리던 요청은 서버로 나가지 않고 같은 오류로 끝난다(각 화면의 다시 시도 안내)
        expect(seen.some(s => s.url === '/articles/home')).toBe(false)
    })
})

describe('이 기기에서만 로그아웃(ST-10)', () => {
    it('표시가 남아 있으면 refresh 쿠키로 다시 로그인하지 않고 서버 로그아웃을 다시 보낸다', async () => {
        const seen: Seen[] = []
        const { mod } = await load(fakeServer(seen, {}), null)
        mod.markPendingServerLogout()
        await expect(mod.restoreSession()).rejects.toMatchObject({
            code: 'ERR_SESSION_ENDED'
        })
        await mod.flushPendingServerLogout()
        expect(seen.some(s => s.url.endsWith('/auth/refresh'))).toBe(false)
        expect(seen.some(s => s.url.endsWith('/auth/logout'))).toBe(true)
        expect(mod.hasPendingServerLogout()).toBe(false)
    })

    it('서버 로그아웃이 또 실패하면 표시를 남긴다', async () => {
        const seen: Seen[] = []
        const { mod } = await load(
            fakeServer(seen, { status: () => 503 }),
            null
        )
        mod.markPendingServerLogout()
        await expect(mod.restoreSession()).rejects.toBeTruthy()
        await mod.flushPendingServerLogout()
        expect(mod.hasPendingServerLogout()).toBe(true)
    })

    it('다시 로그인해 새 토큰이 들어오면 표시를 지운다', async () => {
        const { mod, store } = await load(fakeServer([], {}), null)
        mod.markPendingServerLogout()
        store.setState({ accessToken: 'n.e.w' } as never)
        expect(mod.hasPendingServerLogout()).toBe(false)
    })
})
