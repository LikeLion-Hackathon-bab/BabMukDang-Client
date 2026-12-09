import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 시간 고르기(C-BV2): 창 어디서든 마우스·손가락을 떼면 pick-times 를 보냈다.
// 끌기를 시작하지 않았으면(다음 버튼·채팅 등을 누름) 보내지 않는다.
const socket = { emit: vi.fn() }
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket,
        finalState: null,
        withSeq: <T,>(p: T) => p
    })
}))

import { TimePage } from './TimePage'

const picks = () => socket.emit.mock.calls.filter(c => c[0] === 'pick-times')

function grid() {
    const listbox = screen.getByRole('listbox')
    const track = listbox.parentElement as HTMLElement
    // jsdom 은 배치를 계산하지 않는다. 칸 높이를 정해 줘서 clientY 로 칸을 고르게 한다
    track.getBoundingClientRect = () =>
        ({ top: 0, height: 3200, left: 0, width: 300 }) as DOMRect
    return track
}

beforeEach(() => {
    socket.emit.mockClear()
    // jsdom 에는 scrollIntoView 가 없다(키보드 위치를 보이게 하는 effect)
    Element.prototype.scrollIntoView = vi.fn()
})
afterEach(cleanup)

describe('시간 고르기 pick-times 보내기(C-BV2)', () => {
    it('끌지 않고 다른 곳에서 마우스를 떼면 보내지 않는다', () => {
        render(<TimePage />)
        fireEvent.mouseUp(window)
        fireEvent.mouseUp(document.body)
        expect(picks()).toHaveLength(0)
    })

    it('끌지 않고 다른 곳에서 손가락을 떼면 보내지 않는다', () => {
        render(<TimePage />)
        fireEvent.touchEnd(window)
        expect(picks()).toHaveLength(0)
    })

    it('칸을 누르고 떼면 고른 시간을 한 번 보낸다', () => {
        render(<TimePage />)
        const track = grid()
        fireEvent.mouseDown(track, { clientY: 1610 })
        fireEvent.mouseUp(window)
        expect(picks()).toHaveLength(1)
        expect(picks()[0][1]).toEqual({ times: ['16:00–16:30'] })
        // 다시 다른 곳을 눌렀다 떼도 또 보내지 않는다
        fireEvent.mouseUp(window)
        expect(picks()).toHaveLength(1)
    })

    it('전체 해제 버튼은 한 번만 보낸다', () => {
        render(<TimePage />)
        const track = grid()
        fireEvent.mouseDown(track, { clientY: 1610 })
        fireEvent.mouseUp(window)
        socket.emit.mockClear()
        const clear = screen.getByRole('button', { name: '전체 해제' })
        fireEvent.mouseDown(clear)
        fireEvent.mouseUp(clear)
        fireEvent.click(clear)
        expect(picks()).toHaveLength(1)
        expect(picks()[0][1]).toEqual({ times: [] })
    })

    it('손가락으로 한 칸을 톡 누르면 그 칸이 골라진다(뒤따르는 마우스 호환 이벤트로 다시 풀리지 않는다)', () => {
        render(<TimePage />)
        const track = grid()
        // 브라우저는 톡 누름 뒤에 mousedown·mouseup·click 을 한 번 더 보낸다
        fireEvent.touchStart(track, { touches: [{ clientY: 1610 }] })
        fireEvent.touchEnd(window)
        fireEvent.mouseDown(track, { clientY: 1610 })
        fireEvent.mouseUp(window)
        const slot = screen.getByRole('option', { name: '16:00–16:30' })
        expect(slot.getAttribute('aria-selected')).toBe('true')
        expect(picks()).toHaveLength(1)
        expect(picks()[0][1]).toEqual({ times: ['16:00–16:30'] })
    })
})
