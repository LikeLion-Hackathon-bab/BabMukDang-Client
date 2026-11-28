import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// 실제 Socket 은 연결되자마자 첫 상태를 보낸다. 이 대역도 연결되는 순간 바로 보낸다.
// autoConnect 를 끄지 않으면 io() 를 부른 그 자리에서 연결된 것으로 본다(리스너가 붙기 전).
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const firstState = {
    participants: [
        { userId: '1', username: '김민준' },
        { userId: '2', username: '최서연' },
        { userId: '3', username: '박지윤' }
    ],
    locationInitial: '검증로',
    meetingAt: '2027-01-02T13:00:00'
}
const socketObj = {
    disconnected: true,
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
        for (const h of handlers.get('initial-state-response') ?? [])
            h(firstState)
    }),
    disconnect: vi.fn(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn()
}
vi.mock('socket.io-client', () => ({
    io: (_url: string, opts?: { autoConnect?: boolean }) => {
        if (opts?.autoConnect !== false) socketObj.connect()
        return socketObj
    }
}))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))

import { SocketProvider, useSocket } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

function Waiting() {
    const { participants, locationInitial } = useSocket()
    return (
        <p>
            {participants.length}명 {locationInitial ?? '장소 없음'}
        </p>
    )
}

describe('대기실 첫 상태(연결 직후 오는 initial-state-response)', () => {
    beforeEach(() => {
        handlers.clear()
        socketObj.disconnected = true
        socketObj.connect.mockClear()
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => [] }))
        )
        useAuthStore.setState({ accessToken: 'token' })
    })
    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('리스너를 붙인 뒤에 연결해 첫 상태를 놓치지 않는다', async () => {
        await act(async () => {
            render(
                <MemoryRouter initialEntries={['/announcement/waiting/1']}>
                    <Routes>
                        <Route
                            path="/:matchType/:stage/:roomId"
                            element={
                                <SocketProvider>
                                    <Waiting />
                                </SocketProvider>
                            }
                        />
                    </Routes>
                </MemoryRouter>
            )
        })
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        expect(screen.getByText('3명 검증로')).toBeTruthy()
    })
})
