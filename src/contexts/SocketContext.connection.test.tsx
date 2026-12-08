import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// ST-03·ST-04·FL-06: 끊김 안내 띠, 서버가 끊은 연결 다시 붙기, 끊긴 동안 잠금
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const managerHandlers = new Map<string, Handler[]>()
const fire = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args)
}
const socketObj = {
    connected: false,
    disconnected: true,
    active: false,
    io: {
        on: (e: string, h: Handler) => {
            managerHandlers.set(e, [...(managerHandlers.get(e) ?? []), h])
        },
        off: (e: string, h: Handler) => {
            managerHandlers.set(
                e,
                (managerHandlers.get(e) ?? []).filter(x => x !== h)
            )
        }
    },
    on: (e: string, h: Handler) => {
        handlers.set(e, [...(handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    connect: vi.fn(),
    disconnect: vi.fn(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn()
}
vi.mock('socket.io-client', () => ({ io: () => socketObj }))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: () => null
}))

import { SocketProvider, useSocket } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

const connectNow = () => {
    socketObj.connected = true
    socketObj.disconnected = false
    fire('connect')
}
const drop = (reason: string, active: boolean) => {
    socketObj.connected = false
    socketObj.disconnected = true
    socketObj.active = active
    fire('disconnect', reason)
}

const renderRoom = () =>
    render(
        <MemoryRouter initialEntries={['/announcement/date/3']}>
            <Routes>
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={
                        <SocketProvider>
                            <button type="button">날짜 선택 완료</button>
                        </SocketProvider>
                    }
                />
                <Route
                    path="/matching"
                    element={<p>매칭 화면</p>}
                />
                <Route
                    path="/noti"
                    element={<p>알림함</p>}
                />
            </Routes>
        </MemoryRouter>
    )
const content = () => screen.getByText('날짜 선택 완료').parentElement!

describe('조율방 연결 상태(ST-03·ST-04·FL-06)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        handlers.clear()
        managerHandlers.clear()
        socketObj.connected = false
        socketObj.disconnected = true
        socketObj.active = false
        socketObj.connect.mockReset()
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => [] }))
        )
        useAuthStore.setState({ accessToken: 'token' })
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('망이 끊기면 잠그고, 0.8초 뒤 다시 연결하는 중 띠를 보인다. 다시 붙으면 알리고 푼다', () => {
        renderRoom()
        act(() => connectNow())
        expect(content().hasAttribute('inert')).toBe(false)
        act(() => drop('transport close', true))
        expect(content().hasAttribute('inert')).toBe(true)
        expect(screen.queryByRole('status')).toBeNull()
        act(() => vi.advanceTimersByTime(800))
        expect(screen.getByRole('status').textContent).toContain(
            '다시 연결하는 중'
        )
        // 자동 재시도 중에는 '실패'라고 말하지 않는다
        act(() => fire('connect_error', new Error('xhr poll error')))
        expect(screen.queryByRole('alert')).toBeNull()
        act(() => connectNow())
        expect(content().hasAttribute('inert')).toBe(false)
        expect(screen.getByRole('status').textContent).toContain(
            '다시 연결됐어요'
        )
        act(() => vi.advanceTimersByTime(2000))
        expect(screen.queryByRole('status')).toBeNull()
    })

    it('띠가 뜨기 전에 다시 붙은 짧은 끊김은 아무것도 알리지 않는다', () => {
        renderRoom()
        act(() => connectNow())
        act(() => drop('transport close', true))
        act(() => vi.advanceTimersByTime(300))
        act(() => connectNow())
        act(() => vi.advanceTimersByTime(1000))
        expect(screen.queryByRole('status')).toBeNull()
    })

    it('서버가 끊으면 우리가 다시 붙는다', async () => {
        renderRoom()
        act(() => connectNow())
        await act(async () => drop('io server disconnect', false))
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        expect(content().hasAttribute('inert')).toBe(true)
    })

    it('붙자마자 계속 끊기면 그만두고 다시 시도·나가기를 보인다', async () => {
        renderRoom()
        for (let i = 0; i < 3; i++) {
            act(() => connectNow())
            await act(async () => drop('io server disconnect', false))
        }
        expect(socketObj.connect).toHaveBeenCalledTimes(2)
        const alert = screen.getByRole('alert')
        expect(alert.textContent).toContain('대기실에 연결하지 못했어요')
        act(() => screen.getByText('다시 시도').click())
        expect(socketObj.connect).toHaveBeenCalledTimes(3)
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('자동 재연결을 다 쓰면 실패 안내를 보이고, 나가기는 조율방 나가기 버튼처럼 알림함으로 간다', () => {
        renderRoom()
        act(() => connectNow())
        act(() => drop('transport close', true))
        act(() => fire('connect_error', new Error('xhr poll error')))
        act(() => {
            for (const h of managerHandlers.get('reconnect_failed') ?? []) h()
        })
        expect(screen.getByRole('alert').textContent).toContain(
            '인터넷 연결을 확인하고'
        )
        act(() => screen.getByText('나가기').click())
        expect(screen.getByText('알림함')).toBeTruthy()
    })

    it('우리가 끊은 것(나가기·다시 검색하기)은 알리지 않는다', () => {
        renderRoom()
        act(() => connectNow())
        act(() => drop('io client disconnect', false))
        act(() => vi.advanceTimersByTime(800))
        expect(screen.queryByText(/다시 연결하는 중/)).toBeNull()
        expect(socketObj.connect).not.toHaveBeenCalled()
    })

    it('띠 글자만 바뀌면 useSocket 을 쓰는 화면은 다시 그리지 않는다', () => {
        let renders = 0
        function StageScreen() {
            useSocket()
            renders += 1
            return <button type="button">날짜 선택 완료</button>
        }
        render(
            <MemoryRouter initialEntries={['/announcement/date/3']}>
                <Routes>
                    <Route
                        path="/:matchType/:stage/:roomId"
                        element={
                            <SocketProvider>
                                <StageScreen />
                            </SocketProvider>
                        }
                    />
                </Routes>
            </MemoryRouter>
        )
        act(() => connectNow())
        const before = renders
        // 끊김과 다시 붙음은 한 번씩 다시 그린다(준비 버튼이 socket.connected 로 그린다)
        act(() => drop('transport close', true))
        expect(renders).toBe(before + 1)
        // '다시 연결하는 중' 띠가 뜨는 것만으로는 다시 그리지 않는다
        act(() => vi.advanceTimersByTime(800))
        expect(renders).toBe(before + 1)
        act(() => connectNow())
        expect(renders).toBe(before + 2)
        // '다시 연결됐어요' 띠가 사라지는 것만으로도 다시 그리지 않는다
        act(() => vi.advanceTimersByTime(2000))
        expect(content().hasAttribute('inert')).toBe(false)
        expect(renders).toBe(before + 2)
        // 방 상태가 바뀌면 다시 그린다
        act(() =>
            fire('ready-state-changed', { readyCount: 1, participantCount: 2 })
        )
        expect(renders).toBe(before + 3)
    })

    it('붙고 끊길 때 socket.connected 로 그리는 준비 버튼도 바로 바뀐다(DS-5)', () => {
        function ReadyButton() {
            const { socket } = useSocket()
            return (
                <button
                    type="button"
                    disabled={!socket?.connected}>
                    준비
                </button>
            )
        }
        render(
            <MemoryRouter initialEntries={['/announcement/date/3']}>
                <Routes>
                    <Route
                        path="/:matchType/:stage/:roomId"
                        element={
                            <SocketProvider>
                                <ReadyButton />
                            </SocketProvider>
                        }
                    />
                </Routes>
            </MemoryRouter>
        )
        const button = () =>
            screen.getByRole('button', { name: '준비' }) as HTMLButtonElement
        expect(button().disabled).toBe(true)
        act(() => connectNow())
        expect(button().disabled).toBe(false)
        act(() => drop('transport close', true))
        expect(button().disabled).toBe(true)
        act(() => connectNow())
        expect(button().disabled).toBe(false)
    })
})
