// 탈퇴한 계정(401 MEMBER_WITHDRAWN) 응답 처리 회귀 시험. 실행: npm run test:auth
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

function withdrawnAdapter(calls: string[]): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
        calls.push(`${config.method?.toUpperCase()} ${config.url}`)
        const response = {
            data: { code: 'MEMBER_WITHDRAWN', message: '탈퇴한 계정입니다.' },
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

async function load(calls: string[]) {
    vi.resetModules()
    const adapter = withdrawnAdapter(calls)
    const axios = (await import('axios')).default
    axios.defaults.adapter = adapter
    const mod = await import('./client')
    const { useAuthStore } = await import('@/store')
    mod.client.defaults.adapter = adapter
    let expired = 0
    mod.setSessionExpiredHandler(() => {
        expired++
    })
    useAuthStore.setState({ accessToken: 'a.b.c' } as never)
    return { client: mod.client, expired: () => expired, store: useAuthStore }
}

beforeEach(() => localStorage.clear())

describe('401 MEMBER_WITHDRAWN', () => {
    it('갱신을 시도하지 않고 세션을 끝낸다', async () => {
        const calls: string[] = []
        const page = await load(calls)
        await expect(page.client.get('/friends')).rejects.toMatchObject({
            response: { status: 401 }
        })
        expect(calls.some(c => c.includes('/auth/refresh'))).toBe(false)
        expect(page.expired()).toBe(1)
        expect(page.store.getState().accessToken).toBeFalsy()
    })

    it('handlesWithdrawn 요청은 화면이 처리하도록 세션을 그대로 둔다', async () => {
        const calls: string[] = []
        const page = await load(calls)
        await expect(
            page.client.delete('/members/me', { handlesWithdrawn: true })
        ).rejects.toMatchObject({
            response: { data: { code: 'MEMBER_WITHDRAWN' } }
        })
        expect(calls).toEqual(['DELETE /members/me'])
        expect(page.expired()).toBe(0)
    })
})
