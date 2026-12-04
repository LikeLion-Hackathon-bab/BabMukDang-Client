import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 남은 시간 줄: 연장 두 번 누름 막기·남은 횟수, '다시 고르기' 초점 이동(E2E-14·15)
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
const extendStage = vi.fn()
const recoordinate = vi.fn()
let timer: Record<string, unknown> | null = null
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        stageTimer: timer,
        extendStage,
        recoordinate,
        stage: 'restaurant',
        stageSeq: 5,
        matchType: 'announcement'
    })
}))

vi.mock('@/store/authStore', () => ({
    useAuthStore: (pick: (s: { userId: string }) => unknown) =>
        pick({ userId: '7' })
}))

import { StageTimerBar } from './StageTimerBar'

beforeEach(() => {
    extendStage.mockReset()
    recoordinate.mockReset()
    timer = {
        stage: 'restaurant',
        stageSeq: 5,
        deadlineAt: Date.now() + 120_000,
        offset: 0,
        extended: false,
        extendMs: 30_000,
        extendsLeft: 2,
        extendMax: 3
    }
})
afterEach(() => cleanup())

describe('StageTimerBar', () => {
    it('+30초는 남은 횟수를 보여 주고 다 쓰면 다 썼다고 남긴다', () => {
        const { rerender } = render(<StageTimerBar />)
        const btn = screen.getByRole('button', {
            name: '+30초 늘리기, 2번 남음'
        })
        expect(btn.textContent).toBe('+30초(2번 남음)')
        // 방에는 남았어도 내가 한도(2번)를 다 쓰면 다 썼다고 보인다
        timer = {
            ...timer,
            extendPerUser: 2,
            extendedByUser: { '7': 2 }
        }
        rerender(<StageTimerBar />)
        expect(screen.queryByRole('button', { name: /늘리기/ })).toBeNull()
        expect(screen.getByText('연장 다 썼어요')).toBeTruthy()
    })

    it('연장은 서버 답이 올 때까지 한 번만 보낸다', () => {
        render(<StageTimerBar />)
        const btn = screen.getByRole('button', { name: /30초 늘리기/ })
        fireEvent.click(btn)
        fireEvent.click(btn)
        expect(extendStage).toHaveBeenCalledTimes(1)
        expect((btn as HTMLButtonElement).disabled).toBe(true)
    })

    it('돌아갈 단계를 고르면 돌아가기로 초점이 가고, 취소·Esc 하면 다시 고르기로 돌아온다', () => {
        render(<StageTimerBar />)
        const toggle = screen.getByRole('button', { name: '다시 고르기' })
        fireEvent.click(toggle)
        fireEvent.click(screen.getByRole('button', { name: /장소/ }))
        const goBack = screen.getByRole('button', { name: '돌아가기' })
        expect(document.activeElement).toBe(goBack)
        expect(goBack.getAttribute('aria-describedby')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '취소' }))
        expect(document.activeElement).toBe(toggle)
        expect(toggle.getAttribute('aria-expanded')).toBe('false')

        fireEvent.click(toggle)
        act(() => {
            fireEvent.keyDown(
                screen.getByRole('button', { name: '메뉴 다시 고르기' }),
                { key: 'Escape' }
            )
        })
        expect(document.activeElement).toBe(toggle)
        expect(toggle.getAttribute('aria-expanded')).toBe('false')
    })

    it('돌아가기를 누르면 고른 단계로 요청한다', () => {
        render(<StageTimerBar />)
        fireEvent.click(screen.getByRole('button', { name: '다시 고르기' }))
        fireEvent.click(screen.getByRole('button', { name: /장소/ }))
        fireEvent.click(screen.getByRole('button', { name: '돌아가기' }))
        expect(recoordinate).toHaveBeenCalledWith('location-vote')
    })
})
