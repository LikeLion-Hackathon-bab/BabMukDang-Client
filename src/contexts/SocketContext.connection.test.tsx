import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createSocketEvents } from '@/test/fakeSocket'

// ST-03·ST-04·FL-06: 끊김 안내 띠, 서버가 끊은 연결 다시 붙기, 끊긴 동안 잠금
const events = createSocketEvents()
const { handlers, fire } = events
// socket.io Manager(socket.io) 이벤트도 같은 대역으로
const manager = createSocketEvents()
const managerHandlers = manager.handlers
const socketObj = {
    connected: false,
    disconnected: true,
    active: false,
    io: { on: manager.on, off: manager.off },
    on: events.on,
    off: events.off,
    connect: vi.fn(),
    disconnect: vi.fn(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn()
}
// 서버 주소는 바로 정한다(runtime-config.json 읽기는 runtimeConfig.test.ts 가 본다)
vi.mock('@/lib/runtimeConfig', () => ({ wsUrlNow: () => 'http://ws.test' }))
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

    it('끊겨 단계 화면이 잠겨도 채팅(unlocked)은 잠기지 않는다(C-QA2)', () => {
        render(
            <MemoryRouter initialEntries={['/announcement/date/3']}>
                <Routes>
                    <Route
                        path="/:matchType/:stage/:roomId"
                        element={
                            <SocketProvider
                                unlocked={<button type="button">채팅</button>}>
                                <button type="button">날짜 선택 완료</button>
                            </SocketProvider>
                        }
                    />
                </Routes>
            </MemoryRouter>
        )
        act(() => connectNow())
        act(() => drop('transport close', true))
        expect(content().hasAttribute('inert')).toBe(true)
        const chat = screen.getByRole('button', { name: '채팅' })
        expect(chat.closest('[inert]')).toBeNull()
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
            manager.fire('reconnect_failed')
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

// C-FU2: 같은 사용자 연결 상한(Socket SC-1) 때문에 탭끼리 서로 끊는 연쇄를 막는다
class FakeChannel {
    static open: FakeChannel[] = []
    onmessage: ((event: { data: unknown }) => void) | null = null
    constructor(public name: string) {
        FakeChannel.open.push(this)
    }
    postMessage(data: unknown) {
        for (const c of FakeChannel.open)
            if (c !== this && c.name === this.name) c.onmessage?.({ data })
    }
    close() {
        FakeChannel.open = FakeChannel.open.filter(c => c !== this)
    }
}

describe('다른 탭과 연결 상한(C-FU2)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        handlers.clear()
        managerHandlers.clear()
        socketObj.connected = false
        socketObj.disconnected = true
        socketObj.active = false
        socketObj.connect.mockReset()
        FakeChannel.open = []
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ json: async () => [] }))
        )
        vi.stubGlobal('BroadcastChannel', FakeChannel)
        useAuthStore.setState({ accessToken: 'token' })
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('서버가 connection-replaced 를 보내고 끊으면 다시 붙지 않고, 누를 때만 여기서 다시 연다', async () => {
        renderRoom()
        act(() => connectNow())
        act(() =>
            fire('connection-replaced', {
                reason: 'too-many-sockets',
                message:
                    '다른 탭이나 기기에서 대기실을 열어 이 연결을 닫았어요.'
            })
        )
        await act(async () => drop('io server disconnect', false))
        await act(async () => vi.advanceTimersByTime(15_000))
        expect(socketObj.connect).not.toHaveBeenCalled()
        expect(screen.getByRole('alert').textContent).toContain(
            '다른 탭이나 기기에서 대기실을 열어'
        )
        act(() => screen.getByText('여기서 계속하기').click())
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('옛 Socket 이라 까닭이 없어도, 방금 다른 탭이 대기실에 붙었으면 다시 붙지 않는다', async () => {
        renderRoom()
        act(() => connectNow())
        const otherTab = new FakeChannel('bmd-room-tabs')
        act(() =>
            otherTab.postMessage({
                type: 'room-open',
                tabId: 'other-tab',
                room: 'announcement:3'
            })
        )
        await act(async () => drop('io server disconnect', false))
        expect(socketObj.connect).not.toHaveBeenCalled()
        expect(screen.getByRole('alert').textContent).toContain(
            '다른 탭이나 기기에서 대기실을 열어'
        )
    })

    it('다른 탭이 붙은 지 오래면 예전처럼 다시 붙는다', async () => {
        renderRoom()
        act(() => connectNow())
        const otherTab = new FakeChannel('bmd-room-tabs')
        otherTab.postMessage({
            type: 'room-open',
            tabId: 'other-tab',
            room: 'announcement:3'
        })
        act(() => vi.advanceTimersByTime(6_000))
        await act(async () => drop('io server disconnect', false))
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
    })

    it('이 탭이 붙기 시작하면(manager open)·붙으면 다른 탭에 알린다', () => {
        const otherTab = new FakeChannel('bmd-room-tabs')
        const got: unknown[] = []
        otherTab.onmessage = e => got.push(e.data)
        renderRoom()
        act(() => manager.fire('open'))
        act(() => connectNow())
        expect(got).toHaveLength(2)
        expect(got[0]).toMatchObject({
            type: 'room-open',
            room: 'announcement:3'
        })
    })

    it('연결이 너무 많다는 거절은 retryAfterMs 뒤 한 번만 다시 붙고, 또 거절되면 탭을 닫으라고 안내한다', () => {
        renderRoom()
        const tooMany = () =>
            Object.assign(new Error('Too many connections'), {
                data: { reason: 'too-many-connections', retryAfterMs: 2000 }
            })
        act(() => fire('connect_error', tooMany()))
        expect(screen.queryByRole('alert')).toBeNull()
        act(() => vi.advanceTimersByTime(1999))
        expect(socketObj.connect).not.toHaveBeenCalled()
        act(() => vi.advanceTimersByTime(1))
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        act(() => fire('connect_error', tooMany()))
        act(() => vi.advanceTimersByTime(30_000))
        expect(socketObj.connect).toHaveBeenCalledTimes(1)
        expect(screen.getByRole('alert').textContent).toContain(
            '안 쓰는 탭을 닫고'
        )
        act(() => screen.getByText('다시 시도').click())
        expect(socketObj.connect).toHaveBeenCalledTimes(2)
    })
})
