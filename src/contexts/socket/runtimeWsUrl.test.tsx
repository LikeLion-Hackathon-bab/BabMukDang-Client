// 소켓 연결과 presign 이 runtime-config.json 의 서버 주소를 먼저 쓰고, 못 읽으면 env 로 돌아간다(C-FU1, 보안 RX-3)
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type FakeSocket = { removeAllListeners: () => void; close: () => void }
const ioMock = vi.hoisted(() =>
    vi.fn<(url: string, opts?: unknown) => FakeSocket>(() => ({
        removeAllListeners: vi.fn(),
        close: vi.fn()
    }))
)
vi.mock('socket.io-client', () => ({ io: ioMock }))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({
    isTokenExpiring: () => false,
    refreshTokens: async () => ({ data: { accessToken: 'token' } })
}))
const post = vi.hoisted(() =>
    vi.fn(async () => ({
        data: { key: 'k', putUrl: 'https://s3/put', cdnUrl: 'https://cdn/x' }
    }))
)
vi.mock('axios', async orig => {
    const actual = await orig<typeof import('axios')>()
    return {
        ...actual,
        default: { ...actual.default, create: () => ({ post }) }
    }
})

import { useRoomSocket } from './useRoomSocket'
import { presignArticle } from '@/apis/upload'
import { resetRuntimeConfigCache } from '@/lib/runtimeConfig'
import { useAuthStore } from '@/store/authStore'

const ENV = 'https://ws.old-ip.sslip.io'
const NEW = 'https://ws.new-ip.sslip.io'

const serveConfig = (body: unknown, ok = true) =>
    vi.stubGlobal(
        'fetch',
        vi.fn(async (url: string) => {
            if (url !== '/runtime-config.json') throw new Error(url)
            return { ok, json: async () => body }
        })
    )

const openRoom = async () => {
    renderHook(() =>
        useRoomSocket({
            matchType: 'invitation',
            roomId: '7',
            navigate: vi.fn(),
            onNewSocket: vi.fn()
        })
    )
    await act(async () => {})
}

beforeEach(() => {
    vi.stubEnv('VITE_WEBSOCKET_URL', ENV)
    resetRuntimeConfigCache()
    ioMock.mockClear()
    post.mockClear()
    useAuthStore.setState({ accessToken: 'header.e30.sig' })
})
afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
})

describe('소켓 연결 주소', () => {
    it('runtime-config.json 의 주소로 연결한다', async () => {
        serveConfig({ wsUrl: NEW })
        await openRoom()
        expect(ioMock).toHaveBeenCalledTimes(1)
        expect(ioMock.mock.calls[0][0]).toBe(`${NEW}/invitation`)
    })

    it('파일을 못 읽으면 번들의 env 주소로 연결한다', async () => {
        serveConfig({}, false)
        await openRoom()
        expect(ioMock.mock.calls[0][0]).toBe(`${ENV}/invitation`)
    })
})

describe('presign 주소', () => {
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })

    it('runtime-config.json 의 주소로 Bearer 토큰을 보낸다', async () => {
        serveConfig({ wsUrl: NEW })
        await presignArticle(file)
        expect(post).toHaveBeenCalledWith(
            '/uploads/presign-article',
            expect.anything(),
            expect.objectContaining({ baseURL: NEW })
        )
    })

    it('파일을 못 읽으면 env 주소로 보낸다', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => Promise.reject(new TypeError('offline')))
        )
        await presignArticle(file)
        expect(post).toHaveBeenCalledWith(
            '/uploads/presign-article',
            expect.anything(),
            expect.objectContaining({ baseURL: ENV })
        )
    })
})
