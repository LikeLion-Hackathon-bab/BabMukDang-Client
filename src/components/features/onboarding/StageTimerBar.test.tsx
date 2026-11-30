import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 남은 시간 줄: '1분 더' 두 번 누름 막기, '다시 고르기' 초점 이동(E2E-14·15)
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
        extendMs: 60_000
    }
})
afterEach(() => cleanup())

describe('StageTimerBar', () => {
    it('1분 더는 서버 답이 올 때까지 한 번만 보낸다', () => {
        render(<StageTimerBar />)
        const btn = screen.getByRole('button', { name: '1분 더' })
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
