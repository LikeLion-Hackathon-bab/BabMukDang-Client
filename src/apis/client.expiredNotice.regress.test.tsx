// 쓰던 중 로그인이 풀렸을 때 로그인 화면에 이유를 넘기는지(C-AX1). 실행: npm run test:regress:unit
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

// 모든 요청(갱신 포함)에 401을 돌려주는 서버
const unauthorized: AxiosAdapter = async (
    config: InternalAxiosRequestConfig
) => {
    throw Object.assign(new Error('status 401'), {
        isAxiosError: true,
        config,
        response: {
            data: { code: 401, message: 'UNAUTHORIZED' },
            status: 401,
            statusText: '',
            headers: {},
            config,
            request: {}
        }
    })
}

async function load(accessToken: string | null) {
    vi.resetModules()
    const axios = (await import('axios')).default
    axios.defaults.adapter = unauthorized
    const mod = await import('./client')
    const { useAuthStore } = await import('@/store')
    mod.client.defaults.adapter = unauthorized
    useAuthStore.setState({ accessToken } as never)
    return mod
}

beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
    window.history.replaceState(null, '', '/meeting')
})

describe('로그인 만료 안내 (C-AX1)', () => {
    it('토큰을 가진 채 갱신이 거절되면 로그인 화면 state 에 안내를 넣는다', async () => {
        const mod = await load('a.b.c')
        await expect(mod.client.get('/meetings')).rejects.toBeTruthy()
        expect(window.location.pathname).toBe('/login')
        expect(window.history.state?.usr).toEqual({
            notice: mod.SESSION_EXPIRED_NOTICE
        })
    })

    it('토큰 없이 처음 온 사람에게는 안내를 넣지 않는다', async () => {
        const mod = await load(null)
        await expect(mod.client.get('/meetings')).rejects.toBeTruthy()
        expect(window.history.state?.usr?.notice).toBeUndefined()
    })
})
