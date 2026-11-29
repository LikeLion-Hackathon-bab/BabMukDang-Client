// 되돌리기 안내 회귀: 포커스를 잃은 뒤 뜨면 버튼으로 포커스가 가고, 포커스가 있는 동안은 닫히지 않는다.
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { GlobalNotice } from './GlobalNotice'
import { useNoticeStore } from '@/store/noticeStore'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
    cleanup()
    act(() => useNoticeStore.getState().clear())
    vi.useRealTimers()
})

describe('GlobalNotice 되돌리기', () => {
    it('포커스를 잃은 상태면 버튼으로 옮기고, 포커스가 있는 동안 닫지 않는다', () => {
        render(<GlobalNotice />)
        const run = vi.fn()
        act(() =>
            useNoticeStore.getState().show('홈에서 이 글을 숨겼어요.', {
                label: '되돌리기',
                run
            })
        )
        const button = screen.getByRole('button', { name: '되돌리기' })
        expect(document.activeElement).toBe(button)
        act(() => vi.advanceTimersByTime(8000))
        expect(useNoticeStore.getState().message).toBe(
            '홈에서 이 글을 숨겼어요.'
        )
        act(() => button.blur())
        act(() => vi.advanceTimersByTime(5000))
        expect(useNoticeStore.getState().message).toBeNull()
        expect(run).not.toHaveBeenCalled()
    })

    it('다른 곳에 포커스가 있으면 빼앗지 않고 5초 뒤 닫힌다', () => {
        render(
            <>
                <input aria-label="입력" />
                <GlobalNotice />
            </>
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
})
