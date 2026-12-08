import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { Socket } from 'socket.io-client'
import { useSocketEvent } from './useSocketEvent'

// on/off 만 흉내 내는 가짜 소켓. emit 으로 서버 이벤트를 보낸다
function fakeSocket() {
    const listeners = new Map<string, Set<(d: unknown) => void>>()
    const socket = {
        on: vi.fn((e: string, h: (d: unknown) => void) => {
            if (!listeners.has(e)) listeners.set(e, new Set())
            listeners.get(e)!.add(h)
        }),
        off: vi.fn((e: string, h: (d: unknown) => void) => {
            listeners.get(e)?.delete(h)
        })
    }
    const emit = (e: string, d?: unknown) =>
        listeners.get(e)?.forEach(h => h(d))
    const count = (e: string) => listeners.get(e)?.size ?? 0
    return { socket: socket as unknown as Socket, raw: socket, emit, count }
}

describe('useSocketEvent', () => {
    it('붙어 있는 동안 이벤트를 handler 로 넘기고, 화면을 떠나면 뗀다', () => {
        const s = fakeSocket()
        const handler = vi.fn()
        const { unmount } = renderHook(() =>
            useSocketEvent<{ names: string[] }>(
                s.socket,
                'menu-pick-updated',
                handler
            )
        )
        expect(s.count('menu-pick-updated')).toBe(1)
        s.emit('menu-pick-updated', { names: ['김밥'] })
        expect(handler).toHaveBeenCalledWith({ names: ['김밥'] })
        unmount()
        expect(s.count('menu-pick-updated')).toBe(0)
    })

    it('handler 가 바뀌어도 다시 구독하지 않고 최신 handler 를 부른다', () => {
        const s = fakeSocket()
        const first = vi.fn()
        const second = vi.fn()
        const { rerender } = renderHook(
            ({ h }) => useSocketEvent(s.socket, 'stage-changed', h),
            { initialProps: { h: first } }
        )
        rerender({ h: second })
        expect(s.raw.on).toHaveBeenCalledTimes(1)
        expect(s.raw.off).not.toHaveBeenCalled()
        s.emit('stage-changed', { stage: 'menu' })
        expect(first).not.toHaveBeenCalled()
        expect(second).toHaveBeenCalledWith({ stage: 'menu' })
    })

    it('소켓이 바뀌면 이전 소켓에서 떼고 새 소켓에 붙인다', () => {
        const a = fakeSocket()
        const b = fakeSocket()
        const handler = vi.fn()
        const { rerender } = renderHook(
            ({ socket }) => useSocketEvent(socket, 'action-rejected', handler),
            { initialProps: { socket: a.socket } }
        )
        rerender({ socket: b.socket })
        expect(a.count('action-rejected')).toBe(0)
        expect(b.count('action-rejected')).toBe(1)
        a.emit('action-rejected', 'old')
        b.emit('action-rejected', 'new')
        expect(handler).toHaveBeenCalledTimes(1)
        expect(handler).toHaveBeenCalledWith('new')
    })

    it('소켓이 없으면 아무것도 하지 않는다', () => {
        const handler = vi.fn()
        expect(() =>
            renderHook(() => useSocketEvent(null, 'x', handler))
        ).not.toThrow()
    })

    it('이 handler 만 뗀다(같은 이벤트의 다른 리스너는 그대로)', () => {
        const s = fakeSocket()
        const other = vi.fn()
        s.socket.on('stage-changed', other)
        const { unmount } = renderHook(() =>
            useSocketEvent(s.socket, 'stage-changed', vi.fn())
        )
        unmount()
        s.emit('stage-changed', {})
        expect(other).toHaveBeenCalledTimes(1)
    })
})
