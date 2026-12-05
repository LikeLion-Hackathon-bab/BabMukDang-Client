import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// ST-02: 토큰을 갱신해도 조율방 소켓을 끊지 않는다. 새 토큰은 다음 (재)연결 때 auth 함수가 읽는다.
type Handler = (...args: unknown[]) => void
type AuthFn = (cb: (data: { token: string | null }) => void) => void
const handlers = new Map<string, Handler[]>()
const ioCalls: { auth: AuthFn }[] = []
const socketObj = {
    disconnected: true,
    connected: false,
    active: false,
    on: (e: string, h: Handler) => {
        handlers.set(e, [...(handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    connect: vi.fn(() => {
        socketObj.disconnected = false
    }),
    disconnect: vi.fn(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn()
}
const fire = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args)
}
vi.mock('socket.io-client', () => ({
    io: (_url: string, opts: { auth: AuthFn }) => {
        ioCalls.push(opts)
        return socketObj
    }
}))
const refresh = vi.fn(async () => undefined)
vi.mock('@/apis', () => ({ refresh: () => refresh() }))
const expiring = new Set<string>()
vi.mock('@/apis/client', () => ({
    isTokenExpiring: (t: string) => expiring.has(t)
}))

import { SocketProvider } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

const renderRoom = () =>
    render(
        <MemoryRouter initialEntries={['/announcement/date/3']}>
            <Routes>
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={
                        <SocketProvider>
                            <p>방</p>
                        </SocketProvider>
                    }
                />
            </Routes>
        </MemoryRouter>
    )

const authOf = (fn: AuthFn) =>
    new Promise<{ token: string | null }>(resolve => fn(resolve))

describe('토큰 갱신과 조율방 소켓(ST-02)', () => {
    beforeEach(() => {
        handlers.clear()
        ioCalls.length = 0
        expiring.clear()
        refresh.mockReset()
        refresh.mockImplementation(async () => undefined)
        socketObj.disconnected = true
        socketObj.connect.mockClear()
        socketObj.close.mockClear()
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => [] }))
        )
        useAuthStore.setState({ accessToken: 'token-1' })
    })
    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('토큰이 바뀌어도 소켓을 다시 만들거나 닫지 않는다', async () => {
        await act(async () => {
            renderRoom()
        })
        expect(ioCalls).toHaveLength(1)
        await act(async () => {
            useAuthStore.setState({ accessToken: 'token-2' })
        })
        expect(ioCalls).toHaveLength(1)
        expect(socketObj.close).not.toHaveBeenCalled()
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
    })

    it('(재)연결할 때는 그때의 최신 토큰을 보낸다', async () => {
        await act(async () => {
            renderRoom()
        })
        expect(await authOf(ioCalls[0].auth)).toEqual({ token: 'token-1' })
        useAuthStore.setState({ accessToken: 'token-2' })
        expect(await authOf(ioCalls[0].auth)).toEqual({ token: 'token-2' })
    })

    it('곧 만료될 토큰이면 먼저 갱신하고 새 토큰으로 붙는다', async () => {
        expiring.add('token-1')
        refresh.mockImplementation(async () => {
            useAuthStore.setState({ accessToken: 'token-2' })
        })
        await act(async () => {
            renderRoom()
        })
        expect(await authOf(ioCalls[0].auth)).toEqual({ token: 'token-2' })
        expect(refresh).toHaveBeenCalledTimes(1)
    })

    it('만료 토큰으로 거절되면 갱신한 뒤 같은 소켓으로 한 번 다시 붙는다', async () => {
        await act(async () => {
            renderRoom()
        })
        expiring.add('token-1')
        socketObj.connect.mockClear()
        await act(async () => {
            fire('connect_error', new Error('Unauthorized: invalid token'))
        })
        expect(refresh).toHaveBeenCalledTimes(1)
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        expect(ioCalls).toHaveLength(1)
    })

    it('갱신 도중 방을 나가면 갱신이 끝나도 닫힌 소켓을 다시 열지 않는다', async () => {
        let finish: () => void = () => {}
        refresh.mockImplementation(
            () => new Promise<undefined>(r => (finish = () => r(undefined)))
        )
        let view: ReturnType<typeof renderRoom> | undefined
        await act(async () => {
            view = renderRoom()
        })
        expiring.add('token-1')
        socketObj.connect.mockClear()
        await act(async () => {
            fire('connect_error', new Error('Unauthorized: invalid token'))
        })
        await act(async () => {
            view?.unmount()
        })
        await act(async () => {
            finish()
        })
        expect(socketObj.connect).not.toHaveBeenCalled()
    })
})
