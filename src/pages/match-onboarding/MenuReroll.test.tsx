import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// AI 메뉴 다시 추천받기(C-RM3)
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
    emit: vi.fn()
}
const rerollMenu = vi.fn()
let initialState: unknown = null
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: socketObj,
        initialState,
        categories: [],
        withSeq: (p: unknown) => p,
        rerollMenu
    }),
    useRoomParticipants: () => []
}))

import { MenuPage } from './MenuPage'

const menus = (labels: string[], picked: string[] = []) => ({
    stage: 'menu',
    initialState: {
        availableMenus: labels.map((label, i) => ({
            code: String(i),
            label,
            recommended: true
        })),
        menuPerUserSelections: picked.map(menuId => ({
            menuId,
            selectedUsers: ['1']
        })),
        rerollsLeft: 2
    }
})

beforeEach(() => {
    handlers.clear()
    rerollMenu.mockClear()
})
afterEach(() => cleanup())

describe('메뉴 다시 추천받기', () => {
    it('아무도 안 골랐으면 바로 요청하고, 새 메뉴판이 올 때까지 자리를 보인다', () => {
        initialState = menus(['김밥', '라면'])
        const { rerender } = render(<MenuPage />)
        fireEvent.click(screen.getByRole('button', { name: /다시 추천받기/ }))
        expect(rerollMenu).toHaveBeenCalledTimes(1)
        act(() =>
            fire('stage-changed', { stage: 'menu', reason: 'menu-reroll' })
        )
        expect(screen.getByText('메뉴를 새로 추천받는 중…')).toBeTruthy()
        expect(screen.queryByText('김밥')).toBeNull()
        initialState = {
            ...menus(['짬뽕', '돈가스']),
            initialState: {
                ...menus(['짬뽕', '돈가스']).initialState,
                rerollsLeft: 1
            }
        }
        rerender(<MenuPage />)
        expect(screen.getByText('짬뽕')).toBeTruthy()
        expect(screen.getByRole('button', { name: /1번 남음/ })).toBeTruthy()
    })

    it('고른 사람이 있으면 지워진다고 먼저 묻는다', () => {
        initialState = menus(['김밥', '라면'], ['김밥'])
        render(<MenuPage />)
        fireEvent.click(screen.getByRole('button', { name: /다시 추천받기/ }))
        expect(rerollMenu).not.toHaveBeenCalled()
        expect(screen.getByText('메뉴를 다시 추천받을까요?')).toBeTruthy()
        fireEvent.click(
            screen
                .getAllByRole('button', { name: '다시 추천받기' })
                .slice(-1)[0]
        )
        expect(rerollMenu).toHaveBeenCalledTimes(1)
    })

    it('속도 제한으로 거절되면 다시 누를 수 있다', () => {
        initialState = menus(['김밥', '라면'])
        render(<MenuPage />)
        const button = () =>
            screen.getByRole('button', {
                name: /다시 추천받기/
            }) as HTMLButtonElement
        fireEvent.click(button())
        expect(button().disabled).toBe(true)
        act(() =>
            fire('action-rejected', {
                reason: 'rate-limited',
                event: 'reroll-menu'
            })
        )
        expect(button().disabled).toBe(false)
    })

    it('남은 횟수가 없거나 옛 서버면 버튼을 숨긴다', () => {
        initialState = {
            ...menus(['김밥']),
            initialState: { ...menus(['김밥']).initialState, rerollsLeft: 0 }
        }
        const { rerender } = render(<MenuPage />)
        expect(
            screen.queryByRole('button', { name: /다시 추천받기/ })
        ).toBeNull()
        const old = menus(['김밥']) as { initialState: Record<string, unknown> }
        delete old.initialState.rerollsLeft
        initialState = { ...old }
        rerender(<MenuPage />)
        expect(
            screen.queryByRole('button', { name: /다시 추천받기/ })
        ).toBeNull()
    })
})
