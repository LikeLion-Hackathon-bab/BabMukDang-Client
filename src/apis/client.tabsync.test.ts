// 탭 사이 계정 전환·로그아웃 회귀 시험. 실행: npm run test:auth
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import axios from 'axios'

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
