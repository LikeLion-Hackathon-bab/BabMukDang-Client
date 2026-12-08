// AI 점검 AI2-01·AI5-08 회귀: 조율방 메뉴판 알레르기 안내와 머리 문구
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const socketObj = { on: vi.fn(), off: vi.fn(), emit: vi.fn() }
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

const NOTICE =
    '참여자 알레르기를 메뉴 이름으로 짐작해 걸렀어요. 주문 전에 식당에 확인해 주세요.'
const board = (extra: Record<string, unknown> = {}) => ({
    stage: 'menu',
    initialState: {
        availableMenus: [
            { code: '01011001', label: '김치찌개', recommended: true },
            { code: '01011002', label: '된장찌개', recommended: true }
        ],
        menuPerUserSelections: [],
        ...extra
    }
})
const flat = () => document.body.textContent?.replace(/\s+/g, ' ') ?? ''

afterEach(() => cleanup())

describe('조율방 메뉴판 안내', () => {
    it('참여자 알레르기로 거른 메뉴판이면 짐작이라고 밝히고 확인을 권한다', () => {
        initialState = board({ allergyFiltered: true })
        render(<MenuPage />)
        expect(flat()).toContain(NOTICE)
        // 누구 알레르기인지는 밝히지 않는다
        expect(flat()).not.toMatch(/님의? 알레르기/)
    })

    it('거르지 않았거나 옛 Socket 처럼 값이 없으면 안내하지 않는다', () => {
        initialState = board({ allergyFiltered: false })
        render(<MenuPage />)
        expect(flat()).not.toContain('메뉴 이름으로 짐작해')
        cleanup()
        initialState = board()
        render(<MenuPage />)
        expect(flat()).not.toContain('메뉴 이름으로 짐작해')
    })

    it('AI 메뉴판 머리 문구는 실제 하는 일대로 쓴다', () => {
        initialState = board()
        render(<MenuPage />)
        expect(
            screen.getByText('모두의 취향과 알레르기를 반영한 메뉴판이에요')
        ).toBeTruthy()
        expect(screen.queryByText('AI가 메뉴 추천을 했어요!')).toBeNull()
    })
})
