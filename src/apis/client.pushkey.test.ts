// 세션이 끝날 때 푸시 토큰 기억값을 지우는 조건 회귀 시험. 실행: npm run test:auth
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

// 보호 API 는 401(code), refresh 는 늘 401
function adapter(code: string): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
        const refresh = (config.url ?? '').includes('/auth/refresh')
        const response = {
            data: refresh ? { code: 'REQUEST_002' } : { code },
            status: 401,
            statusText: '',
            headers: {},
            config,
            request: {}
        }
        throw Object.assign(new Error('status 401'), {
            isAxiosError: true,
            config,
            response
        })
    }
}

async function load(code: string) {
    vi.resetModules()
    const a = adapter(code)
    const axios = (await import('axios')).default
    axios.defaults.adapter = a
    const mod = await import('./client')
    const { useAuthStore } = await import('@/store')
    mod.client.defaults.adapter = a
    mod.setSessionExpiredHandler(() => {})
    useAuthStore.setState({ accessToken: 'a.b.c' } as never)
    return mod.client
}

beforeEach(() => {
    localStorage.clear()
    localStorage.setItem('bmd-push-token', 'fcm-1')
})

describe('세션이 끝날 때 푸시 토큰 기억값', () => {
    it('모든 기기 로그아웃(REQUEST_015)으로 끝나면 지운다', async () => {
        const client = await load('REQUEST_015')
        await expect(client.get('/friends')).rejects.toBeTruthy()
        expect(localStorage.getItem('bmd-push-token')).toBeNull()
    })

    it('refresh 가 그냥 만료돼 끝나면 남긴다(서버 행이 남아 다음 로그아웃이 지울 수 있게)', async () => {
        const client = await load('REQUEST_001')
        await expect(client.get('/friends')).rejects.toBeTruthy()
        expect(localStorage.getItem('bmd-push-token')).toBe('fcm-1')
    })
})
