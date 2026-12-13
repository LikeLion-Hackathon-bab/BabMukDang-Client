// 정지된 계정(403 MEMBER_SUSPENDED) 응답 처리 회귀 시험(A-API-1). 실행: npm run test:auth
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AxiosAdapter, InternalAxiosRequestConfig } from 'axios'

const SUSPENDED = {
    code: 'MEMBER_SUSPENDED',
    message: '이용이 정지된 계정입니다.'
}

function adapter(
    calls: string[],
    reply: (url: string) => { status: number; data: unknown }
): AxiosAdapter {
    return async (config: InternalAxiosRequestConfig) => {
        calls.push(`${config.method?.toUpperCase()} ${config.url}`)
        const { status, data } = reply(config.url ?? '')
        const response = {
            data,
            status,
            statusText: '',
            headers: {},
            config,
            request: {}
        }
        if (status < 400) return response
        throw Object.assign(new Error(`status ${status}`), {
            isAxiosError: true,
            config,
            response
        })
    }
}

async function load(reply: (url: string) => { status: number; data: unknown }) {
    vi.resetModules()
    const calls: string[] = []
    const a = adapter(calls, reply)
    const axios = (await import('axios')).default
    axios.defaults.adapter = a
    const mod = await import('./client')
    const { useAuthStore } = await import('@/store')
    mod.client.defaults.adapter = a
    const notices: (string | undefined)[] = []
    mod.setSessionExpiredHandler(notice => {
        notices.push(notice)
    })
    useAuthStore.setState({ accessToken: 'a.b.c' } as never)
    return { mod, calls, notices, store: useAuthStore }
}

beforeEach(() => localStorage.clear())

describe('403 MEMBER_SUSPENDED', () => {
    it('갱신하지 않고 정지 안내와 함께 세션을 끝낸다', async () => {
        const page = await load(() => ({ status: 403, data: SUSPENDED }))
        await expect(page.mod.client.get('/friends')).rejects.toMatchObject({
            response: { status: 403 }
        })
        expect(page.calls).toEqual(['GET /friends'])
        expect(page.notices).toEqual([page.mod.MEMBER_SUSPENDED_NOTICE])
        expect(page.store.getState().accessToken).toBeFalsy()
    })

    it('여러 요청이 동시에 403 이어도 안내는 한 번', async () => {
        const page = await load(() => ({ status: 403, data: SUSPENDED }))
        await Promise.allSettled([
            page.mod.client.get('/friends'),
            page.mod.client.get('/notifications'),
            page.mod.client.get('/meetings')
        ])
        expect(page.notices).toHaveLength(1)
    })

    it('갱신이 403 MEMBER_SUSPENDED 면 만료가 아니라 정지 안내', async () => {
        const page = await load(url =>
            url.includes('/auth/refresh')
                ? { status: 403, data: SUSPENDED }
                : { status: 401, data: { code: 'REQUEST_012' } }
        )
        await expect(page.mod.client.get('/friends')).rejects.toBeTruthy()
        expect(page.notices).toHaveLength(1)
        expect(page.notices[0]).toContain('이용이 제한된 계정')
    })

    it('다른 403(권한 없음)은 세션을 그대로 둔다', async () => {
        const page = await load(() => ({
            status: 403,
            data: { code: 'REQUEST_004', message: '접근 권한이 없습니다.' }
        }))
        await expect(page.mod.client.get('/posts/1')).rejects.toBeTruthy()
        expect(page.notices).toEqual([])
        expect(page.store.getState().accessToken).toBe('a.b.c')
    })

    it('보통 갱신 실패(401)는 기존 만료 안내(알림 값 없음)', async () => {
        const page = await load(url =>
            url.includes('/auth/refresh')
                ? { status: 401, data: { code: 'REQUEST_011' } }
                : { status: 401, data: { code: 'REQUEST_012' } }
        )
        await expect(page.mod.client.get('/friends')).rejects.toBeTruthy()
        expect(page.notices).toEqual([undefined])
    })

    it('토큰 없이 들어와 갱신이 403 MEMBER_SUSPENDED 면 정지 안내 화면으로 가고 이의 제기 토큰을 둔다(C-UX14)', async () => {
        vi.resetModules()
        sessionStorage.clear()
        const calls: string[] = []
        const a = adapter(calls, () => ({
            status: 403,
            data: { ...SUSPENDED, data: { appealToken: 'appeal.jwt.x' } }
        }))
        const axios = (await import('axios')).default
        axios.defaults.adapter = a
        const mod = await import('./client')
        mod.client.defaults.adapter = a
        window.history.replaceState(null, '', '/')
        const reload = vi.fn()
        const replace = vi.fn()
        const original = window.location
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: { ...original, pathname: '/', search: '', reload, replace }
        })
        try {
            await expect(mod.restoreSession()).rejects.toBeTruthy()
            expect(replace).toHaveBeenCalledWith('/suspended')
            expect(reload).not.toHaveBeenCalled()
            const { storedAppealToken } = await import('@/lib/appealToken')
            expect(storedAppealToken()).toBe('appeal.jwt.x')
        } finally {
            Object.defineProperty(window, 'location', {
                configurable: true,
                value: original
            })
        }
    })

    it('정지 안내 화면에서 갱신이 실패해도(쿠키 지워짐) 다른 곳으로 보내지 않는다', async () => {
        vi.resetModules()
        const calls: string[] = []
        const a = adapter(calls, () => ({
            status: 401,
            data: { code: 'REQUEST_011' }
        }))
        const axios = (await import('axios')).default
        axios.defaults.adapter = a
        const mod = await import('./client')
        mod.client.defaults.adapter = a
        const reload = vi.fn()
        const replace = vi.fn()
        const original = window.location
        Object.defineProperty(window, 'location', {
            configurable: true,
            value: {
                ...original,
                pathname: '/suspended',
                search: '',
                reload,
                replace
            }
        })
        try {
            await expect(mod.restoreSession()).rejects.toBeTruthy()
            expect(replace).not.toHaveBeenCalled()
            expect(reload).not.toHaveBeenCalled()
        } finally {
            Object.defineProperty(window, 'location', {
                configurable: true,
                value: original
            })
        }
    })
})
