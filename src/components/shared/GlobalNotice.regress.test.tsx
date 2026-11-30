// 되돌리기 안내 회귀: 포커스를 잃은 뒤 뜨면 버튼으로 포커스가 가고, 포커스가 있는 동안은 닫히지 않는다.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { GlobalNotice } from './GlobalNotice'
import { useNoticeStore } from '@/store/noticeStore'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
    cleanup()
    act(() => useNoticeStore.getState().clear())
    vi.useRealTimers()
})

describe('GlobalNotice 되돌리기', () => {
    it('포커스를 잃은 상태면 버튼으로 옮기지만, 그것만으로 붙잡지 않아 5초 뒤 닫힌다', () => {
        render(<GlobalNotice />, { wrapper: MemoryRouter })
        act(() =>
            useNoticeStore.getState().show('홈에서 이 글을 숨겼어요.', {
                label: '되돌리기',
                run: vi.fn()
            })
        )
        const button = screen.getByRole('button', { name: '되돌리기' })
        expect(document.activeElement).toBe(button)
        act(() => vi.advanceTimersByTime(5000))
        expect(useNoticeStore.getState().message).toBeNull()
    })

    it('키보드로 다루는 동안은 닫지 않고, 그래도 15초가 넘으면 닫는다', () => {
        render(<GlobalNotice />, { wrapper: MemoryRouter })
        act(() =>
            useNoticeStore.getState().show('홈에서 이 글을 숨겼어요.', {
                label: '되돌리기',
                run: vi.fn()
            })
        )
        const button = screen.getByRole('button', { name: '되돌리기' })
        act(() => {
            fireEvent.keyDown(button, { key: 'Tab' })
        })
        act(() => vi.advanceTimersByTime(8000))
        expect(useNoticeStore.getState().message).toBe(
            '홈에서 이 글을 숨겼어요.'
        )
        act(() => vi.advanceTimersByTime(7000))
        expect(useNoticeStore.getState().message).toBeNull()
    })

    it('다른 곳에 포커스가 있으면 빼앗지 않고 5초 뒤 닫힌다', () => {
        render(
            <>
                <input aria-label="입력" />
                <GlobalNotice />
            </>,
            { wrapper: MemoryRouter }
        )
        const input = screen.getByLabelText('입력')
        input.focus()
        act(() =>
            useNoticeStore.getState().show('홈에서 이 글을 숨겼어요.', {
                label: '되돌리기',
                run: vi.fn()
            })
        )
        expect(document.activeElement).toBe(input)
        act(() => vi.advanceTimersByTime(5000))
        expect(useNoticeStore.getState().message).toBeNull()
    })

    it('버튼에 to 가 있으면 안내를 띄운 화면이 닫혔어도 그 주소로 옮긴다', () => {
        render(
            <MemoryRouter initialEntries={['/matching']}>
                <GlobalNotice />
                <Routes>
                    <Route
                        path="/matching"
                        element={<div>매칭 화면</div>}
                    />
                    <Route
                        path="/invitation-group/:id"
                        element={<div>그룹 화면</div>}
                    />
                </Routes>
            </MemoryRouter>
        )
        act(() =>
            useNoticeStore.getState().show('친구 2명에게 초대장을 보냈어요.', {
                label: '보기',
                to: '/invitation-group/9'
            })
        )
        fireEvent.click(screen.getByRole('button', { name: '보기' }))
        expect(screen.getByText('그룹 화면')).toBeTruthy()
        expect(useNoticeStore.getState().message).toBeNull()
    })
})
