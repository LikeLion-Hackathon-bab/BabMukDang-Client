// C-QA5: 공백만 넣어도 보내기 버튼이 켜져 보였다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', () => ({
    SendIcon: () => null,
    DeleteCircleIcon: () => null
}))

import { CommentInput } from './CommentInput'

const renderInput = (value: string, onSubmit = vi.fn()) => {
    render(
        <CommentInput
            value={value}
            onChange={() => {}}
            onSubmit={onSubmit}
            sending={false}
            replyTo={null}
            onCancelReply={() => {}}
        />
    )
    return onSubmit
}

describe('댓글 보내기 버튼(C-QA5)', () => {
    afterEach(cleanup)

    it('공백뿐이면 흐리게 두고 눌러도·Enter 로도 보내지 않는다', () => {
        const onSubmit = renderInput('   ')
        const send = screen.getByRole('button', { name: '댓글 보내기' })
        expect(send.getAttribute('aria-disabled')).toBe('true')
        fireEvent.click(send)
        fireEvent.keyDown(screen.getByLabelText('댓글 입력'), { key: 'Enter' })
        expect(onSubmit).not.toHaveBeenCalled()
    })

    it('글자가 있으면 보낸다', () => {
        const onSubmit = renderInput('맛있겠다')
        const send = screen.getByRole('button', { name: '댓글 보내기' })
        expect(send.getAttribute('aria-disabled')).toBeNull()
        fireEvent.click(send)
        expect(onSubmit).toHaveBeenCalledTimes(1)
    })
})
