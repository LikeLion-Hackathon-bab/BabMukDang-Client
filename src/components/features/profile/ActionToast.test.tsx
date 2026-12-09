import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ActionToast } from './ActionToast'

afterEach(() => {
    cleanup()
    vi.useRealTimers()
    document.getElementById('toast-region')?.remove()
})

// 댓글 화면이 따로 만들던 위쪽 토스트(CommentToast)를 ActionToast placement='top' 으로 합쳤다(C-CL4)
describe('ActionToast 자리(C-CL4)', () => {
    it('기본은 화면 아래 공용 자리에 쌓는다', () => {
        render(
            <ActionToast
                message="저장하지 못했어요."
                onClose={() => {}}
            />
        )
        const region = document.getElementById('toast-region')
        expect(region?.textContent).toContain('저장하지 못했어요.')
    })

    it("placement='top' 은 공용 자리 밖, 머리 영역 바로 아래에 띄우고 3초 뒤 닫는다", () => {
        vi.useFakeTimers()
        const onClose = vi.fn()
        render(
            <ActionToast
                message="댓글을 남기지 못했어요."
                onClose={onClose}
                placement="top"
            />
        )
        const status = screen.getByRole('status')
        expect(status.textContent).toContain('댓글을 남기지 못했어요.')
        expect(
            document.getElementById('toast-region')?.contains(status) ?? false
        ).toBe(false)
        expect(status.parentElement?.className).toContain('top-60')
        act(() => {
            vi.advanceTimersByTime(3000)
        })
        expect(onClose).toHaveBeenCalledTimes(1)
    })
})
