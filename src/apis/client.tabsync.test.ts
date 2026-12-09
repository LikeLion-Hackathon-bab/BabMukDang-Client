// 탭 사이 계정 전환·로그아웃 회귀 시험. 실행: npm run test:auth
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios, { AxiosError, AxiosHeaders } from 'axios'

function b64url(obj: object) {
    return btoa(JSON.stringify(obj))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '')
}
const token = (sub: string, ttlSec = 3600) => {
    const iat = Math.floor(Date.now() / 1000)
    return `${b64url({ alg: 'HS384' })}.${b64url({ sub, iat, exp: iat + ttlSec })}.sig`
}
const persisted = (accessToken: string | null) =>
    JSON.stringify({
        state: { accessToken, userId: null, username: null },
        version: 1
    })

async function load() {
    vi.resetModules()
    const client = await import('./client')
    const { useAuthStore } = await import('@/store')
    const changed = vi.fn()
    const expired = vi.fn()
    client.setAccountChangedHandler(changed)
    client.setSessionExpiredHandler(expired)
    return { client, useAuthStore, changed, expired }
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('갱신 결과가 다른 계정 토큰일 때', () => {
    it('이전 계정 정보를 지우고 계정 전환 처리를 부른다', async () => {
        const { client, useAuthStore, changed } = await load()
        useAuthStore.setState({
            accessToken: token('6', -10),
            userId: '6',
            username: '김민준'
        })
        const next = token('7')
        vi.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: next } }
        })
        await client.refreshTokens()
        const s = useAuthStore.getState()
        expect(changed).toHaveBeenCalledTimes(1)
        expect(s.accessToken).toBe(next)
        expect(s.userId).toBeNull()
        expect(s.username).toBeNull()
    })

    it('같은 계정이면 토큰만 바꾸고 화면 정보는 그대로 둔다', async () => {
        const { client, useAuthStore, changed } = await load()
        useAuthStore.setState({
            accessToken: token('6', -10),
            userId: '6',
            username: '김민준'
        })
        const next = token('6')
        vi.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: next } }
        })
        await client.refreshTokens()
        expect(changed).not.toHaveBeenCalled()
        expect(useAuthStore.getState()).toMatchObject({
            accessToken: next,
            userId: '6',
            username: '김민준'
        })
    })

    it('토큰이 없고 userId만 남은 상태(새로고침 복원)도 비교한다', async () => {
        const { client, useAuthStore, changed } = await load()
        useAuthStore.setState({
            accessToken: null,
            userId: '6',
            username: '김민준'
        })
        vi.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: token('7') } }
        })
        await client.refreshTokens()
        expect(changed).toHaveBeenCalledTimes(1)
        expect(useAuthStore.getState().userId).toBeNull()
    })
})

describe('다른 탭의 auth-storage 변경', () => {
    it('다른 계정으로 바뀌면 계정 전환 처리를 부른다', async () => {
        const { client, useAuthStore, changed, expired } = await load()
        useAuthStore.setState({
            accessToken: token('6'),
            userId: '6',
            username: '김민준'
        })
        const next = token('7')
        client.handleAuthStorageChange(persisted(next))
        expect(changed).toHaveBeenCalledTimes(1)
        expect(expired).not.toHaveBeenCalled()
        expect(useAuthStore.getState()).toMatchObject({
            accessToken: next,
            userId: null
        })
    })

    it('로그아웃되면 이 탭도 세션을 끝낸다', async () => {
        const { client, useAuthStore, changed, expired } = await load()
        useAuthStore.setState({
            accessToken: token('6'),
            userId: '6',
            username: '김민준'
        })
        client.handleAuthStorageChange(persisted(null))
        expect(expired).toHaveBeenCalledTimes(1)
        expect(changed).not.toHaveBeenCalled()
        expect(useAuthStore.getState().accessToken).toBeNull()
    })

    it('같은 계정의 토큰 갱신은 무시한다', async () => {
        const { client, useAuthStore, changed, expired } = await load()
        const mine = token('6')
        useAuthStore.setState({
            accessToken: mine,
            userId: '6',
            username: '김민준'
        })
        client.handleAuthStorageChange(persisted(token('6')))
        expect(changed).not.toHaveBeenCalled()
        expect(expired).not.toHaveBeenCalled()
        expect(useAuthStore.getState().accessToken).toBe(mine)
    })

    it('이 탭이 로그아웃 상태면 아무것도 하지 않는다', async () => {
        const { client, useAuthStore, changed, expired } = await load()
        useAuthStore.setState({ accessToken: null })
        client.handleAuthStorageChange(persisted(token('7')))
        expect(changed).not.toHaveBeenCalled()
        expect(expired).not.toHaveBeenCalled()
    })

    it('switchAccount는 빈 토큰을 저장하지 않고 한 번에 바꾼다', async () => {
        const { useAuthStore } = await load()
        useAuthStore.setState({
            accessToken: token('6'),
            userId: '6',
            username: '김민준'
        })
        const writes: (string | null)[] = []
        const orig = Storage.prototype.setItem
        vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (
            this: Storage,
            k: string,
            v: string
        ) {
            if (k === 'auth-storage')
                writes.push(JSON.parse(v).state.accessToken)
            return orig.call(this, k, v)
        })
        useAuthStore.getState().switchAccount(token('7'))
        expect(writes.length).toBeGreaterThan(0)
        expect(writes.every(w => w !== null)).toBe(true)
    })
})

// 탭 사이 갱신 한 번만(C-BV1). Spring 은 refresh 토큰을 회전한다.
// 두 탭이 같은 쿠키로 동시에 갱신하면 늦은 쪽이 "두 번 전 토큰"이 되어 401 을 받고, 그 탭이 로그아웃하면서 다른 탭까지 끝냈다.
function installFakeLocks() {
    let tail: Promise<unknown> = Promise.resolve()
    const request = vi.fn(
        (
            _name: string,
            optsOrTask: unknown,
            maybeTask?: () => Promise<unknown>
        ) => {
            const task = (
                typeof optsOrTask === 'function' ? optsOrTask : maybeTask
            ) as () => Promise<unknown>
            const run = tail.then(() => task())
            tail = run.catch(() => undefined)
            return run
        }
    )
    Object.defineProperty(navigator, 'locks', {
        value: { request },
        configurable: true
    })
    return request
}

describe('여러 탭의 동시 갱신(C-BV1)', () => {
    afterEach(() => {
        Reflect.deleteProperty(navigator, 'locks')
    })

    it('Web Locks 가 있으면 두 탭이 동시에 갱신해도 서버에는 한 번만 보낸다', async () => {
        installFakeLocks()
        const old = token('6', -10)
        localStorage.setItem('auth-storage', persisted(old))
        const tabA = await load()
        const tabB = await load()
        expect(tabA.useAuthStore.getState().accessToken).toBe(old)
        expect(tabB.useAuthStore.getState().accessToken).toBe(old)
        const next = token('6')
        const post = vi.spyOn(axios, 'post').mockImplementation(
            () =>
                new Promise(resolve =>
                    setTimeout(
                        () =>
                            resolve({
                                data: { data: { accessToken: next } }
                            }),
                        20
                    )
                )
        )
        await Promise.all([
            tabA.client.refreshTokens(),
            tabB.client.refreshTokens()
        ])
        expect(post).toHaveBeenCalledTimes(1)
        expect(tabA.useAuthStore.getState().accessToken).toBe(next)
        expect(tabB.useAuthStore.getState().accessToken).toBe(next)
        expect(tabA.expired).not.toHaveBeenCalled()
        expect(tabB.expired).not.toHaveBeenCalled()
    })

    it('Web Locks 가 없을 때 다른 탭이 먼저 회전해 401 을 받으면, 그 탭이 저장한 토큰을 쓰고 로그아웃하지 않는다', async () => {
        const old = token('6', -10)
        localStorage.setItem('auth-storage', persisted(old))
        const tab = await load()
        const fromOtherTab = token('6')
        vi.spyOn(axios, 'post').mockImplementation(async () => {
            // 이 요청이 서버에서 처리되는 사이 다른 탭이 먼저 회전하고 새 토큰을 저장했다
            localStorage.setItem('auth-storage', persisted(fromOtherTab))
            throw new AxiosError('401', '401', undefined, undefined, {
                status: 401,
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { code: 401 }
            })
        })
        await tab.client.refreshTokens()
        expect(tab.expired).not.toHaveBeenCalled()
        expect(tab.useAuthStore.getState().accessToken).toBe(fromOtherTab)
    })

    it('다른 탭이 저장한 토큰이 없으면 전처럼 세션을 끝낸다', async () => {
        const old = token('6', -10)
        localStorage.setItem('auth-storage', persisted(old))
        const tab = await load()
        vi.spyOn(axios, 'post').mockRejectedValue(
            new AxiosError('401', '401', undefined, undefined, {
                status: 401,
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { code: 401 }
            })
        )
        await expect(tab.client.refreshTokens()).rejects.toBeTruthy()
        expect(tab.expired).toHaveBeenCalledTimes(1)
    })

    it('다른 탭이 저장한 토큰이 다른 계정이면 받아 쓰지 않는다', async () => {
        const old = token('6', -10)
        localStorage.setItem('auth-storage', persisted(old))
        const tab = await load()
        vi.spyOn(axios, 'post').mockImplementation(async () => {
            localStorage.setItem('auth-storage', persisted(token('7')))
            throw new AxiosError('401', '401', undefined, undefined, {
                status: 401,
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() },
                data: { code: 401 }
            })
        })
        await expect(tab.client.refreshTokens()).rejects.toBeTruthy()
        expect(tab.expired).toHaveBeenCalledTimes(1)
    })
})

describe('잠금을 기다리는 사이 로그아웃(C-BV1)', () => {
    afterEach(() => {
        Reflect.deleteProperty(navigator, 'locks')
    })

    it('다른 탭이 로그아웃하면 잠금을 받은 뒤에도 갱신을 보내지 않는다', async () => {
        // 다른 탭이 잠금을 쥐고 있다
        let release!: () => void
        let tail: Promise<unknown> = new Promise<void>(r => (release = r))
        Object.defineProperty(navigator, 'locks', {
            value: {
                request: (
                    _name: string,
                    optsOrTask: unknown,
                    maybeTask?: () => Promise<unknown>
                ) => {
                    const task = (
                        typeof optsOrTask === 'function'
                            ? optsOrTask
                            : maybeTask
                    ) as () => Promise<unknown>
                    const run = tail.then(() => task())
                    tail = run.catch(() => undefined)
                    return run
                }
            },
            configurable: true
        })
        localStorage.setItem('auth-storage', persisted(token('6', -10)))
        const tab = await load()
        const post = vi.spyOn(axios, 'post').mockResolvedValue({
            data: { data: { accessToken: token('6') } }
        })
        const pending = tab.client.refreshTokens()
        // 다른 탭에서 로그아웃했고 서버에는 못 알렸다(쿠키가 남음)
        localStorage.setItem('auth-storage', persisted(null))
        localStorage.setItem('bmd-pending-logout', '1')
        tab.client.handleAuthStorageChange(persisted(null))
        release()
        await expect(pending).rejects.toBeTruthy()
        expect(post).not.toHaveBeenCalled()
        expect(tab.useAuthStore.getState().accessToken).toBeNull()
        expect(localStorage.getItem('bmd-pending-logout')).toBe('1')
    })
})
