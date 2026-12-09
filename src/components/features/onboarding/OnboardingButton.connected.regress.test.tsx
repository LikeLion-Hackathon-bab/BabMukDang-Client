import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

// 준비 버튼은 Provider 가 주는 connected 로 그린다(C-BV3).
// 소켓 객체의 connected 는 바뀌어도 화면을 다시 그리게 하지 않는다. Provider 값(memo)과 어긋날 수 있었다.
const ctx = {
    socket: { connected: true, emit: vi.fn() },
    connected: false,
    readyCount: 0,
    participantCount: 3,
    stage: 'time',
    isSelfReady: false,
    setIsSelfReady: vi.fn(),
    withSeq: <T,>(p: T) => p,
    initialState: null
}
vi.mock('@/contexts/SocketContext', () => ({ useSocket: () => ctx }))

import { OnboardingButton } from './OnboardingButton'

afterEach(cleanup)

const renderButton = () =>
    render(
        <MemoryRouter initialEntries={['/onboarding/time']}>
            <OnboardingButton />
        </MemoryRouter>
    )

describe('준비 버튼 연결 상태(C-BV3)', () => {
    it('Provider 가 끊김으로 보면 소켓 객체 값과 상관없이 누를 수 없다', () => {
        ctx.socket.connected = true
        ctx.connected = false
        renderButton()
        expect(screen.getByRole('button')).toHaveProperty('disabled', true)
    })

    it('Provider 가 붙음으로 보면 누를 수 있다', () => {
        ctx.socket.connected = true
        ctx.connected = true
        renderButton()
        expect(screen.getByRole('button')).toHaveProperty('disabled', false)
    })
})
