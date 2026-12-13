// 정지 안내 화면의 이의 제기 토큰 받기 회귀 시험(C-UX14). 실행: npm run test:auth
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

const SUSPENDED = {
    code: 'MEMBER_SUSPENDED',
    message: '이용이 정지된 계정입니다.',
    data: { appealToken: 'tok' }
}

// 서버처럼 첫 갱신만 403 + 토큰, 그 뒤 갱신은 기기 세션이 지워져 401
function serverLike(calls: string[]): AxiosAdapter {
    let refreshed = 0
    return async (config: InternalAxiosRequestConfig) => {
        calls.push(`${config.method?.toUpperCase()} ${config.url}`)
        await new Promise(r => setTimeout(r, 5))
        const first =
            String(config.url).includes('/auth/refresh') && refreshed++ === 0
        const status = first ? 403 : 401
        const response = {
            data: first ? SUSPENDED : { code: 'INVALID_REFRESH' },
            status,
            statusText: '',
            headers: {},
            config,
            request: {}
        }
        throw Object.assign(new Error(`status ${status}`), {
            isAxiosError: true,
            config,
            response
        })
    }
}

async function load() {
    vi.resetModules()
    const calls: string[] = []
    const a = serverLike(calls)
    const axios = (await import('axios')).default
    axios.defaults.adapter = a
    const client = await import('./client')
    client.client.defaults.adapter = a
    client.setSessionExpiredHandler(() => {})
    const appeal = await import('./suspensionAppeal')
    return { client, appeal, calls }
}

beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
})

describe('obtainAppealToken', () => {
    it('화면 틀의 세션 복원과 동시에 불러도 갱신은 한 번이고 토큰을 받는다', async () => {
        const { client, appeal, calls } = await load()
        const [restored, got] = await Promise.allSettled([
            client.restoreSession(),
            appeal.obtainAppealToken()
        ])
        expect(restored.status).toBe('rejected')
        expect(got).toEqual({
            status: 'fulfilled',
            value: { kind: 'token', token: 'tok' }
        })
        expect(calls.filter(c => c.includes('/auth/refresh'))).toHaveLength(1)
    })

    it('세션 복원이 먼저 끝난 뒤에 불러도 저장된 토큰을 쓴다', async () => {
        const { client, appeal, calls } = await load()
        await expect(client.restoreSession()).rejects.toBeTruthy()
        await expect(appeal.obtainAppealToken()).resolves.toEqual({
            kind: 'token',
            token: 'tok'
        })
        expect(calls.filter(c => c.includes('/auth/refresh'))).toHaveLength(1)
    })

    it('다른 계정으로 로그인하면 남은 토큰을 지운다', async () => {
        const { client, appeal } = await load()
        await appeal.obtainAppealToken()
        const { storedAppealToken } = await import('@/lib/appealToken')
        expect(storedAppealToken()).toBe('tok')
        const { useAuthStore } = await import('@/store')
        useAuthStore.setState({ accessToken: 'x.y.z' } as never)
        expect(storedAppealToken()).toBeNull()
        void client
    })
})
