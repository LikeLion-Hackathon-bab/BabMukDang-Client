import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 소켓 대역: on 으로 붙은 핸들러를 직접 부른다
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const socket = {
    on: (e: string, h: Handler) =>
        handlers.set(e, [...(handlers.get(e) ?? []), h]),
    off: (e: string, h: Handler) =>
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        ),
    emit: vi.fn()
}
const fire = (e: string, data: unknown) =>
    act(() => {
        for (const h of handlers.get(e) ?? []) h(data)
    })
const ctx = {
    socket,
    initialState: null as unknown,
    reconnect: vi.fn()
}
vi.mock('@/contexts/SocketContext', () => ({ useSocket: () => ctx }))
vi.mock('@/store', () => ({
    useAuthStore: (sel?: (s: { userId: string }) => unknown) =>
        sel ? sel({ userId: '1' }) : { userId: '1' }
}))
vi.mock('@/components', () => ({
    LocationVoteItem: (p: {
        location: { id: string; name: string }
        isSelected: boolean
        handleLocationSelect: (id: string) => void
    }) => (
        <button
            aria-pressed={p.isSelected}
            onClick={() => p.handleLocationSelect(p.location.id)}>
            {p.location.name}
        </button>
    ),
    RestaurantCard: () => null
}))

import { LocationVotePage } from './LocationVotePage'
import { RestaurantPage } from './RestaurantPage'

const pressed = (name: string) =>
    screen.getByRole('button', { name }).getAttribute('aria-pressed')

beforeEach(() => {
    handlers.clear()
    socket.emit.mockClear()
    ctx.reconnect.mockClear()
})
afterEach(cleanup)

describe('장소 투표: 늦게 온 갱신이 방금 고른 후보를 되돌리지 않는다', () => {
    const vote = {
        stage: 'location-vote',
        initialState: {
            candidates: [
                { id: 'a', name: '신촌역' },
                { id: 'b', name: '홍대입구역' }
            ],
            voteState: { a: ['1'], b: [] }
        }
    }

    it('B 를 누른 뒤 A 표가 담긴 이전 갱신이 와도 B 를 유지하고, B 반영 갱신 뒤에도 B', () => {
        ctx.initialState = vote
        render(<LocationVotePage />)
        expect(pressed('신촌역')).toBe('true')
        fireEvent.click(screen.getByRole('button', { name: '홍대입구역' }))
        expect(pressed('홍대입구역')).toBe('true')
        fire('location-vote-updated', { voteState: { a: ['1'], b: [] } })
        expect(pressed('홍대입구역')).toBe('true')
        fire('location-vote-updated', { voteState: { a: [], b: ['1'] } })
        expect(pressed('홍대입구역')).toBe('true')
        // 이후에는 서버 값을 다시 따른다(다른 기기에서 바꾼 경우)
        fire('location-vote-updated', { voteState: { a: ['1'], b: [] } })
        expect(pressed('신촌역')).toBe('true')
    })

    it('잠금 거부로 현재 단계 상태가 다시 오면 서버 값으로 되돌린다', () => {
        ctx.initialState = vote
        const { rerender } = render(<LocationVotePage />)
        fireEvent.click(screen.getByRole('button', { name: '홍대입구역' }))
        ctx.initialState = { ...vote, initialState: { ...vote.initialState } }
        rerender(<LocationVotePage />)
        expect(pressed('신촌역')).toBe('true')
    })
})

describe("식당 검색 실패: '다시 검색하기' 연타", () => {
    const failed = {
        stage: 'restaurant',
        initialState: {
            initialRestaurants: [],
            restaurantUserList: [],
            searchFailed: true
        }
    }

    it('여러 번 눌러도 다시 연결은 한 번, 다음 상태가 오면 다시 누를 수 있다', () => {
        ctx.initialState = failed
        const { rerender } = render(<RestaurantPage />)
        const button = screen.getByRole('button', { name: '다시 검색하기' })
        fireEvent.click(button)
        fireEvent.click(screen.getByRole('button', { name: /다시 검색/ }))
        fireEvent.click(screen.getByRole('button', { name: /다시 검색/ }))
        expect(ctx.reconnect).toHaveBeenCalledTimes(1)
        ctx.initialState = {
            ...failed,
            initialState: { ...failed.initialState }
        }
        rerender(<RestaurantPage />)
        fireEvent.click(screen.getByRole('button', { name: '다시 검색하기' }))
        expect(ctx.reconnect).toHaveBeenCalledTimes(2)
    })

    it('상태가 오지 않아도 10초 뒤 다시 누를 수 있다', () => {
        vi.useFakeTimers()
        try {
            ctx.initialState = failed
            render(<RestaurantPage />)
            fireEvent.click(
                screen.getByRole('button', { name: '다시 검색하기' })
            )
            act(() => {
                vi.advanceTimersByTime(10_000)
            })
            fireEvent.click(
                screen.getByRole('button', { name: '다시 검색하기' })
            )
            expect(ctx.reconnect).toHaveBeenCalledTimes(2)
        } finally {
            vi.useRealTimers()
        }
    })
})
