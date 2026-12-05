import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useState } from 'react'
import { ChatInput } from './ChatInput'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

function Harness({
    onSend,
    max = 500,
    initial = ''
}: {
    onSend: (text: string) => void
    max?: number
    initial?: string
}) {
    const [text, setText] = useState(initial)
    const send = () => {
        onSend(text)
        setText('')
    }
    return (
        <ChatInput
            newMessage={text}
            setNewMessage={setText}
            handleKeyPress={e => {
                if (e.key === 'Enter') send()
            }}
            handleSendMessage={send}
            maxLength={max}
        />
    )
}

describe('채팅 입력(AX-01·AX-04·AX-07)', () => {
    afterEach(cleanup)

    it('한글 조합 중 Enter 는 보내지 않고, 조합이 끝난 Enter 만 보낸다', () => {
        const onSend = vi.fn()
        render(
            <Harness
                onSend={onSend}
                initial="안녕"
            />
        )
        const input = screen.getByLabelText('메시지 입력')
        fireEvent.keyDown(input, {
            key: 'Enter',
            keyCode: 229,
            isComposing: true
        })
        expect(onSend).not.toHaveBeenCalled()
        fireEvent.keyDown(input, { key: 'Enter', keyCode: 13 })
        expect(onSend).toHaveBeenCalledTimes(1)
        expect(onSend).toHaveBeenCalledWith('안녕')
    })

    it('보내기 버튼을 눌러도 입력칸 초점을 가져가지 않는다', () => {
        render(
            <Harness
                onSend={vi.fn()}
                initial="hi"
            />
        )
        const send = screen.getByLabelText('메시지 보내기')
        expect(fireEvent.pointerDown(send)).toBe(false)
        expect(fireEvent.mouseDown(send)).toBe(false)
    })

    it('한도의 80%부터 글자 수를 보이고, 한도에 닿으면 안내한다', () => {
        render(
            <Harness
                onSend={vi.fn()}
                initial={'a'.repeat(399)}
            />
        )
        expect(screen.queryByText('399/500')).toBeNull()
        cleanup()
        render(
            <Harness
                onSend={vi.fn()}
                initial={'a'.repeat(400)}
            />
        )
        expect(screen.getByText('400/500')).toBeTruthy()
        expect(screen.queryByRole('status')).toBeNull()
        cleanup()
        render(
            <Harness
                onSend={vi.fn()}
                initial={'a'.repeat(500)}
            />
        )
        expect(screen.getByRole('status').textContent).toContain(
            '500자까지 보낼 수 있어요'
        )
    })

    it('붙여넣은 글이 잘리면 넘는 부분이 빠졌다고 알린다', () => {
        render(
            <Harness
                onSend={vi.fn()}
                max={10}
            />
        )
        const input = screen.getByLabelText('메시지 입력') as HTMLInputElement
        fireEvent.paste(input, {
            clipboardData: { getData: () => 'x'.repeat(15) }
        })
        // 브라우저가 maxLength 로 자른 결과
        fireEvent.change(input, { target: { value: 'x'.repeat(10) } })
        expect(screen.getByRole('status').textContent).toContain(
            '넘는 부분은 빠졌어요'
        )
    })
})
