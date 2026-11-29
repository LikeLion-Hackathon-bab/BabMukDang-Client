import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// 단계 번호(stageSeq)와 마감(E2E-16-E01, E2E-14-E05) 처리
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const fire = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args)
}
const socketObj = {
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
    emit: vi.fn(),
    disconnected: true
}
vi.mock('socket.io-client', () => ({ io: () => socketObj }))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: ({ message }: { message: string | null }) =>
        message ? <p role="status">{message}</p> : null
}))

import { SocketProvider, useSocket } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

function Probe() {
    const {
        stage,
        stageSeq,
        stageTimer,
        isSelfReady,
        setIsSelfReady,
        withSeq,
        extendStage
    } = useSocket()
    return (
        <div>
            <p data-testid="state">
                {JSON.stringify({
                    stage,
                    stageSeq,
                    deadlineAt: stageTimer?.deadlineAt ?? null,
                    offset: stageTimer?.offset ?? null,
                    isSelfReady,
                    payload: withSeq({ isReady: true })
                })}
            </p>
            <button onClick={() => setIsSelfReady(true)}>준비</button>
            <button onClick={extendStage}>연장</button>
        </div>
    )
}
const state = () =>
    JSON.parse(screen.getByTestId('state').textContent ?? '{}') as {
        stage: string
        stageSeq: number
        deadlineAt: number | null
        offset: number | null
        isSelfReady: boolean
        payload: { isReady: boolean; stageSeq?: number }
    }

const renderProvider = () =>
    render(
        <MemoryRouter initialEntries={['/announcement/location/12']}>
            <Routes>
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={
                        <SocketProvider>
                            <Probe />
                        </SocketProvider>
                    }
                />
            </Routes>
        </MemoryRouter>
    )

describe('단계 번호와 마감', () => {
    beforeEach(() => {
        handlers.clear()
        socketObj.emit.mockReset()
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

    it('옛 Socket(번호 없음)이면 요청에 번호를 붙이지 않는다', () => {
        renderProvider()
        act(() => fire('stage-changed', { stage: 'location' }))
        expect(state().payload).toEqual({ isReady: true })
        expect(state().deadlineAt).toBeNull()
    })

    it('번호와 마감을 받고, 요청에 번호를 붙이고, 늦게 온 옛 전환은 버린다', () => {
        renderProvider()
        act(() =>
            fire('stage-changed', {
                stage: 'location-vote',
                stageSeq: 3,
                deadlineAt: Date.now() + 180_000,
                serverNow: Date.now()
            })
        )
        expect(state()).toEqual(
            expect.objectContaining({ stage: 'location-vote', stageSeq: 3 })
        )
        expect(state().payload).toEqual({ isReady: true, stageSeq: 3 })
        expect(state().deadlineAt).toBeGreaterThan(Date.now())
        act(() => fire('stage-changed', { stage: 'location', stageSeq: 2 }))
        expect(state().stage).toBe('location-vote')
        expect(state().stageSeq).toBe(3)
    })

    it('번호가 건너뛰면 sync-room 으로 방 상태를 다시 받는다', () => {
        renderProvider()
        act(() => fire('stage-changed', { stage: 'location', stageSeq: 1 }))
        expect(socketObj.emit).not.toHaveBeenCalledWith('sync-room')
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 4 }))
        expect(socketObj.emit).toHaveBeenCalledWith('sync-room')
        expect(state().stage).toBe('menu')
    })

    it('같은 번호로 다시 보낸 상태(snapshot)는 준비 표시를 풀지 않는다', () => {
        renderProvider()
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 5 }))
        act(() => screen.getByText('준비').click())
        expect(state().isSelfReady).toBe(true)
        act(() =>
            fire('stage-changed', {
                stage: 'menu',
                stageSeq: 5,
                snapshot: true,
                deadlineAt: Date.now() + 60_000,
                serverNow: Date.now()
            })
        )
        expect(state().isSelfReady).toBe(true)
        expect(state().deadlineAt).toBeGreaterThan(Date.now())
        // 새 단계면 지금처럼 푼다
        act(() => fire('stage-changed', { stage: 'restaurant', stageSeq: 6 }))
        expect(state().isSelfReady).toBe(false)
    })

    it('stage-timer 로 연장을 받고 안내를 띄운다. 연장은 번호를 붙여 보낸다', () => {
        renderProvider()
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 2 }))
        const at = Date.now() + 240_000
        act(() =>
            fire('stage-timer', {
                stage: 'menu',
                stageSeq: 2,
                deadlineAt: at,
                serverNow: Date.now(),
                extended: true,
                message: '이름1님이 시간을 1분 늘렸어요.'
            })
        )
        expect(state().deadlineAt).toBe(at)
        expect(screen.getByRole('status').textContent).toBe(
            '이름1님이 시간을 1분 늘렸어요.'
        )
        act(() => screen.getByText('연장').click())
        expect(socketObj.emit).toHaveBeenCalledWith('extend-stage', {
            stageSeq: 2
        })
        // 이전 단계 타이머는 버린다
        act(() =>
            fire('stage-timer', {
                stage: 'location',
                stageSeq: 1,
                deadlineAt: 1
            })
        )
        expect(state().deadlineAt).toBe(at)
    })
    it('연결 뒤 첫 상태와 서버가 다시 보낸 상태는 번호가 줄어도 받는다', () => {
        renderProvider()
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 6 }))
        // 다시 연결됐더니 서버 방은 번호가 더 작다(새로 만든 방 등)
        act(() => fire('connect'))
        act(() => fire('stage-changed', { stage: 'location', stageSeq: 1 }))
        expect(state()).toEqual(
            expect.objectContaining({ stage: 'location', stageSeq: 1 })
        )
        expect(state().payload).toEqual({ isReady: true, stageSeq: 1 })
        // 거절 뒤 서버가 보낸 지금 상태(snapshot)도 받는다
        act(() => fire('stage-changed', { stage: 'menu', stageSeq: 4 }))
        act(() =>
            fire('stage-changed', {
                stage: 'location-vote',
                stageSeq: 2,
                snapshot: true
            })
        )
        expect(state().stage).toBe('location-vote')
        expect(state().stageSeq).toBe(2)
        // 그 밖의 늦게 온 옛 전환은 여전히 버린다
        act(() => fire('stage-changed', { stage: 'location', stageSeq: 1 }))
        expect(state().stage).toBe('location-vote')
    })
})
