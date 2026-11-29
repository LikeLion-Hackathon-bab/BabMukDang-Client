import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// socket.io 대역: 이벤트를 직접 일으키고 connect 호출 수를 센다
type Handler = (...args: unknown[]) => void
const fake = {
    handlers: new Map<string, Handler[]>(),
    connect: vi.fn(),
    disconnect: vi.fn(),
    emit(event: string, ...args: unknown[]) {
        for (const h of this.handlers.get(event) ?? []) h(...args)
    }
}
const socketObj = {
    on: (e: string, h: Handler) => {
        fake.handlers.set(e, [...(fake.handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        fake.handlers.set(
            e,
            (fake.handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    connect: () => fake.connect(),
    disconnect: () => fake.disconnect(),
    close: vi.fn(),
    removeAllListeners: vi.fn(),
    emit: vi.fn()
}
vi.mock('socket.io-client', () => ({ io: () => socketObj }))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))
vi.mock('@/components/features/profile/ActionToast', () => ({
    ActionToast: ({ message }: { message: string | null }) =>
        message ? <p>{message}</p> : null
}))

import { SocketProvider, restoreRetryDelay, useSocket } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

function ReconnectButton() {
    const { reconnect, isSelfReady, setIsSelfReady } = useSocket()
    return (
        <>
            <button onClick={reconnect}>다시 검색하기</button>
            <button onClick={() => setIsSelfReady(true)}>준비</button>
            <p>{isSelfReady ? '준비함' : '준비 전'}</p>
        </>
    )
}

const renderProvider = () =>
    render(
        <MemoryRouter initialEntries={['/announcement/restaurant/12']}>
            <Routes>
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={
                        <SocketProvider>
                            <ReconnectButton />
                        </SocketProvider>
                    }
                />
                <Route
                    path="*"
                    element={<p>다른 화면</p>}
                />
            </Routes>
        </MemoryRouter>
    )

const restorePending = () =>
    Object.assign(new Error('Room check failed'), {
        data: { reason: 'restore-pending', retryable: true }
    })

describe('Socket 후속 계약(socket-followups)', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        fake.handlers.clear()
        fake.connect.mockReset()
        fake.disconnect.mockReset()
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

    it('기다림은 1·2·4·5·5초', () => {
        expect([0, 1, 2, 3, 4].map(restoreRetryDelay)).toEqual([
            1000, 2000, 4000, 5000, 5000
        ])
    })

    it('restore-pending 이면 오류를 띄우지 않고 기다렸다 다시 연결한다', () => {
        renderProvider()
        act(() => fake.emit('connect_error', restorePending()))
        expect(screen.queryByRole('alert')).toBeNull()
        expect(fake.connect).not.toHaveBeenCalled()
        act(() => vi.advanceTimersByTime(1000))
        expect(fake.connect).toHaveBeenCalledTimes(1)
    })

    it('5번까지만 다시 연결하고, 그 뒤에는 연결 실패 안내를 띄운다', () => {
        renderProvider()
        for (const delay of [1000, 2000, 4000, 5000, 5000]) {
            act(() => fake.emit('connect_error', restorePending()))
            act(() => vi.advanceTimersByTime(delay))
        }
        expect(fake.connect).toHaveBeenCalledTimes(5)
        act(() => fake.emit('connect_error', restorePending()))
        act(() => vi.advanceTimersByTime(10000))
        expect(fake.connect).toHaveBeenCalledTimes(5)
        expect(screen.getByRole('alert').textContent).toContain(
            '대기실에 연결하지 못했어요'
        )
    })

    it('대기실 멤버가 아니면 다시 연결 대신 홈으로 가기를 보여 준다(CE-29)', () => {
        renderProvider()
        act(() =>
            fake.emit(
                'connect_error',
                new Error('Forbidden: not a room member')
            )
        )
        const alert = screen.getByRole('alert')
        expect(alert.textContent).toContain('이 대기실에 들어갈 수 없어요.')
        expect(alert.textContent).toContain('홈으로 가기')
        expect(alert.textContent).not.toContain('다시 연결하기')
    })

    it('연결되면 다시 5번 기회가 생긴다', () => {
        renderProvider()
        for (const delay of [1000, 2000, 4000, 5000, 5000]) {
            act(() => fake.emit('connect_error', restorePending()))
            act(() => vi.advanceTimersByTime(delay))
        }
        act(() => fake.emit('connect'))
        act(() => fake.emit('connect_error', restorePending()))
        act(() => vi.advanceTimersByTime(1000))
        expect(fake.connect).toHaveBeenCalledTimes(6)
    })

    it('search-failed 는 안내만 하고 저절로 다시 연결하지 않는다. 버튼을 누를 때만', () => {
        renderProvider()
        act(() =>
            fake.emit('action-rejected', {
                reason: 'search-failed',
                stage: 'restaurant',
                message: '식당을 찾지 못했어요.'
            })
        )
        act(() => vi.advanceTimersByTime(30000))
        expect(fake.connect).not.toHaveBeenCalled()
        // 식당 화면이 안내와 '다시 검색하기'를 보여 주므로 토스트는 띄우지 않는다(CE-06)
        expect(
            screen.queryByText('식당을 찾지 못했어요. 다시 검색해 주세요.')
        ).toBeNull()
        act(() => screen.getByText('다시 검색하기').click())
        expect(fake.disconnect).toHaveBeenCalledTimes(1)
        expect(fake.connect).toHaveBeenCalledTimes(1)
    })

    it('location-candidate-replaced 의 message 를 안내로 보여 준다(§11, F48)', () => {
        renderProvider()
        const message =
            '장소 후보는 한 사람당 2개까지예요. 마지막에 넣은 후보를 새 장소로 바꿨어요.'
        act(() =>
            fake.emit('location-candidate-replaced', {
                removedCandidateId: '1',
                removedPlaceName: '망원',
                placeName: '상수',
                message
            })
        )
        expect(screen.getByText(message)).toBeTruthy()
    })
    it('누가 나가서 서버가 내 준비를 풀면 버튼도 준비 전으로 돌아온다', () => {
        useAuthStore.setState({ userId: '1' })
        renderProvider()
        act(() => screen.getByText('준비').click())
        expect(screen.getByText('준비함')).toBeTruthy()
        // 다른 사람 연결만 끊긴 경우: 내 준비는 그대로다
        act(() =>
            fake.emit('leave-room', [
                { userId: '1', ready: true },
                { userId: '2', ready: false }
            ])
        )
        expect(screen.getByText('준비함')).toBeTruthy()
        // 3번이 나가 서버가 모두의 준비를 푼 경우
        act(() =>
            fake.emit('leave-room', [
                { userId: '1', ready: false },
                { userId: '2', ready: false }
            ])
        )
        expect(screen.getByText('준비 전')).toBeTruthy()
    })
})
