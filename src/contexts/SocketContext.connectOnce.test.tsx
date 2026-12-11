import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'

// 소켓을 만들 때마다 새 대역을 주고, 소켓별로 connect·close 순서를 기록한다
type Fake = { name: string; log: string[]; disconnected: boolean }
const sockets: Fake[] = []
// 서버 주소는 바로 정한다(runtime-config.json 읽기는 runtimeConfig.test.ts 가 본다)
vi.mock('@/lib/runtimeConfig', () => ({ wsUrlNow: () => 'http://ws.test' }))
vi.mock('socket.io-client', () => ({
    io: (url: string) => {
        const fake: Fake = { name: url, log: [], disconnected: true }
        sockets.push(fake)
        return {
            get disconnected() {
                return fake.disconnected
            },
            on: () => undefined,
            off: () => undefined,
            emit: () => undefined,
            removeAllListeners: () => undefined,
            connect: () => {
                fake.log.push(
                    fake.log.includes('close')
                        ? 'connect-after-close'
                        : 'connect'
                )
                fake.disconnected = false
            },
            disconnect: () => {
                fake.log.push('disconnect')
                fake.disconnected = true
            },
            close: () => {
                fake.log.push('close')
                fake.disconnected = true
            }
        }
    }
}))
vi.mock('@/apis', () => ({ refresh: vi.fn(async () => undefined) }))
vi.mock('@/apis/client', () => ({ isTokenExpiring: () => false }))

import { SocketProvider } from './SocketContext'
import { useAuthStore } from '@/store/authStore'

function Go() {
    const navigate = useNavigate()
    return (
        <button onClick={() => navigate('/invitation/waiting/2')}>이동</button>
    )
}

describe('소켓마다 처음 한 번만 연결한다(#78 리뷰 minor)', () => {
    beforeEach(() => {
        sockets.length = 0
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

    it('같은 화면에서 matchType 만 바뀌어도 닫은 옛 소켓을 다시 붙이지 않는다', () => {
        render(
            <MemoryRouter initialEntries={['/announcement/waiting/1']}>
                <Routes>
                    <Route
                        path="/:matchType/:stage/:roomId"
                        element={
                            <SocketProvider>
                                <Go />
                            </SocketProvider>
                        }
                    />
                </Routes>
            </MemoryRouter>
        )
        expect(sockets).toHaveLength(1)
        expect(sockets[0].log).toEqual(['connect'])
        act(() => screen.getByRole('button', { name: '이동' }).click())
        expect(sockets).toHaveLength(2)
        expect(sockets[0].log).toEqual(['connect', 'close'])
        expect(sockets[1].log).toEqual(['connect'])
    })
})
