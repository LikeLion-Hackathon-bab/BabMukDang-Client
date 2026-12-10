import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { createSocketEvents } from '@/test/fakeSocket'

// C-RM4: 방 번호 없이 들어와 자동 배정될 때(room-assigned) 주소의 단계가 지금 단계여야 한다.
// Socket 은 연결하자마자 stage-changed → room-assigned 를 잇달아 보낸다. 둘이 한 번에 처리되면
// 예전에는 리스너를 붙일 때의 단계(waiting)로 주소를 만들어 진행 중인 방에서 대기 화면이 떴다.
const events = createSocketEvents()
const { handlers, fire } = events
const socketObj = {
    on: events.on,
    off: events.off,
    connect: vi.fn(),
    disconnect: vi.fn(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn(),
    disconnected: true
}
// 서버 주소는 바로 정한다(runtime-config.json 읽기는 runtimeConfig.test.ts 가 본다)
vi.mock('@/lib/runtimeConfig', () => ({ wsUrlNow: () => 'http://ws.test' }))
vi.mock('socket.io-client', () => ({ io: () => socketObj }))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: () => null
}))

import { SocketProvider } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

function Where() {
    return <p data-testid="path">{useLocation().pathname}</p>
}

const renderAt = (path: string) => {
    const element = (
        <SocketProvider>
            <Where />
        </SocketProvider>
    )
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/:matchType/:stage"
                    element={element}
                />
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={element}
                />
            </Routes>
        </MemoryRouter>
    )
}
const path = () => screen.getByTestId('path').textContent

describe('자동 배정 주소의 단계 (C-RM4)', () => {
    beforeEach(() => {
        handlers.clear()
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

    it('stage-changed 와 room-assigned 가 한 번에 와도 지금 단계로 주소를 만든다', () => {
        renderAt('/announcement/waiting')
        act(() => {
            fire('stage-changed', { stage: 'location', stageSeq: 2 })
            fire('room-assigned', { roomId: '7' })
        })
        expect(path()).toBe('/announcement/location/7')
    })

    it('단계가 먼저 그려진 뒤 배정돼도 지금 단계를 쓴다', () => {
        renderAt('/announcement/waiting')
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 3 }))
        act(() => fire('room-assigned', { roomId: '8' }))
        expect(path()).toBe('/announcement/menu/8')
    })

    it('방 번호가 있는 주소면 room-assigned 로 주소를 바꾸지 않는다', () => {
        renderAt('/announcement/date/5')
        act(() => fire('stage-changed', { stage: 'date', stageSeq: 1 }))
        act(() => fire('room-assigned', { roomId: '9' }))
        expect(path()).toBe('/announcement/date/5')
    })
})
