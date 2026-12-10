// C-02: 마지막(식당) 단계를 서버가 정하고 완료로 넘어가면 완료 화면에 왜 그 식당인지 남는다.
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useParams } from 'react-router-dom'
import { createSocketEvents } from '@/test/fakeSocket'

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
vi.mock('@/hooks/useResolvedPlace', () => ({
    useResolvedPlace: () => ({ status: 'missing' })
}))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

import { SocketProvider } from '@/contexts/SocketContext'
import { useAuthStore } from '@/store/authStore'
import { FinishPage } from './FinishPage'

function Stage() {
    const { stage } = useParams()
    return stage === 'finish' ? <FinishPage /> : <p>식당 고르기</p>
}

const draw = () =>
    render(
        <MemoryRouter initialEntries={['/announcement/restaurant/12']}>
            <Routes>
                <Route
                    path="/:matchType/:stage/:roomId"
                    element={
                        <SocketProvider>
                            <Stage />
                        </SocketProvider>
                    }
                />
            </Routes>
        </MemoryRouter>
    )

describe('완료 화면의 자동 결정 안내(C-02)', () => {
    beforeEach(() => {
        handlers.clear()
        vi.stubGlobal(
            'fetch',
            vi.fn(async () => ({ ok: true, json: async () => [] }))
        )
        useAuthStore.setState({ accessToken: 'token' })
    })
    afterEach(() => {
        cleanup()
        vi.unstubAllGlobals()
    })

    it('식당 단계 마감으로 정해 완료로 넘어오면 서버 문구를 남긴다', () => {
        draw()
        act(() =>
            fire('stage-changed', {
                stage: 'finish',
                decidedBy: 'most-available',
                decidedStage: 'restaurant',
                message:
                    '시간이 지나 준비한 사람 기준으로 식당(한솥)을 정했어요.'
            })
        )
        expect(screen.getByText('밥약이 확정됐어요!', { exact: false }))
        expect(screen.getByRole('status').textContent).toBe(
            '시간이 지나 준비한 사람 기준으로 식당(한솥)을 정했어요.'
        )
    })

    it('문구가 없으면 식당 기준 기본 안내를 쓴다', () => {
        draw()
        act(() =>
            fire('stage-changed', {
                stage: 'finish',
                decidedBy: 'tie-random',
                decidedStage: 'restaurant'
            })
        )
        expect(screen.getByRole('status').textContent).toBe(
            '시간이 지나 동점 식당 중 하나로 정했어요.'
        )
    })

    it('모두 골라서 넘어오면 안내가 없다', () => {
        draw()
        act(() => fire('stage-changed', { stage: 'finish' }))
        expect(screen.getByText('밥약이 확정됐어요!', { exact: false }))
        expect(screen.queryByRole('status')).toBeNull()
    })
})
