// AI 점검 AI3-03 회귀: 메뉴는 한 사람 3개까지. 4번째는 서버에 보내지 않고 같은 문구로 알린다
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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
        rerollMenu: vi.fn()
    }),
    useRoomParticipants: () => []
}))
vi.mock('@/hooks/useResolvedPlace', () => ({
    useResolvedPlace: () => ({ status: 'missing' })
}))

import { MenuPage } from './MenuPage'
import { useAuthStore } from '@/store'
import { actionRejectedNotice } from '@/lib/roomNotice'
import { invitationRouteVoteLimitMap } from '@/constants/onboardingRoute'

const LABELS = ['김치찌개', '된장찌개', '비빔밥', '우동', '짬뽕']
const board = (picked: { menuId: string; selectedUsers: string[] }[]) => ({
    stage: 'menu',
    initialState: {
        availableMenus: LABELS.map((label, i) => ({
            code: `0101100${i}`,
            label,
            recommended: true
        })),
        menuPerUserSelections: picked
    }
})
const card = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
    handlers.clear()
    socketObj.emit.mockClear()
    useAuthStore.setState({ userId: '7' })
})
afterEach(() => {
    cleanup()
    useAuthStore.setState({ userId: null })
})

describe('메뉴 한 사람 3개까지', () => {
    it('이미 3개 골랐으면 다른 메뉴는 보내지 않고 토스트로 알린다', () => {
        initialState = board([
            { menuId: '김치찌개', selectedUsers: ['7'] },
            { menuId: '된장찌개', selectedUsers: ['7', '8'] },
            { menuId: '비빔밥', selectedUsers: ['7'] }
        ])
        render(<MenuPage />)
        fireEvent.click(card('우동'))
        expect(socketObj.emit).not.toHaveBeenCalled()
        expect(screen.getByText('메뉴는 3개까지 고를 수 있어요.')).toBeTruthy()
    })

    it('3개여도 고른 메뉴를 다시 누르면(취소) 보낸다', () => {
        initialState = board([
            { menuId: '김치찌개', selectedUsers: ['7'] },
            { menuId: '된장찌개', selectedUsers: ['7'] },
            { menuId: '비빔밥', selectedUsers: ['7'] }
        ])
        render(<MenuPage />)
        fireEvent.click(card('비빔밥'))
        expect(socketObj.emit).toHaveBeenCalledWith('pick-menu', {
            menuId: '비빔밥'
        })
    })

    it('다른 사람이 고른 것은 세지 않는다', () => {
        initialState = board([
            { menuId: '김치찌개', selectedUsers: ['8'] },
            { menuId: '된장찌개', selectedUsers: ['8'] },
            { menuId: '비빔밥', selectedUsers: ['7', '8'] }
        ])
        render(<MenuPage />)
        fireEvent.click(card('우동'))
        expect(socketObj.emit).toHaveBeenCalledWith('pick-menu', {
            menuId: '우동'
        })
    })

    it('서버 갱신으로 3개가 되면 그 뒤부터 막는다', () => {
        initialState = board([])
        render(<MenuPage />)
        act(() =>
            fire('menu-pick-updated', [
                { menuId: '김치찌개', selectedUsers: ['7'] },
                { menuId: '우동', selectedUsers: ['7'] },
                { menuId: '짬뽕', selectedUsers: ['7'] }
            ])
        )
        fireEvent.click(card('비빔밥'))
        expect(socketObj.emit).not.toHaveBeenCalled()
    })

    it('서버가 menu-limit 로 거절하면 같은 문구를 쓴다', () => {
        expect(
            actionRejectedNotice(
                { reason: 'menu-limit', stage: 'menu', message: '다른 문장' },
                'menu'
            )
        ).toBe('메뉴는 3개까지 고를 수 있어요.')
    })

    it('메뉴판 위 투표 안내에 3개까지라고 적는다', () => {
        expect(invitationRouteVoteLimitMap.menu).toBe('3개까지 고를 수 있어요')
    })
})
