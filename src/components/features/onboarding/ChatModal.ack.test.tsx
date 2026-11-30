import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 대기실 채팅 전송 확인·다시 보내기(E2E-16, TC-D079)
type Handler = (...args: unknown[]) => void
type AckCb = (err: Error | null, res?: unknown) => void
const handlers = new Map<string, Handler[]>()
const fire = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args)
}
const sent: { event: string; payload: unknown; cb?: AckCb }[] = []
const socketObj: Record<string, unknown> & { connected?: boolean } = {
    on: (e: string, h: Handler) => {
        handlers.set(e, [...(handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    emit: (event: string, payload: unknown) => {
        sent.push({ event, payload })
    },
    timeout: () => ({
        emit: (event: string, payload: unknown, cb: AckCb) => {
            sent.push({ event, payload, cb })
        }
    })
}
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({ socket: socketObj, chatMessages: [], roomId: 'r1' })
}))

import { ChatModal } from './ChatModal'
import { useAuthStore } from '@/store'

const type = (text: string) => {
    const input = screen.getByRole('textbox')
    fireEvent.change(input, { target: { value: text } })
    fireEvent.keyDown(input, { key: 'Enter' })
}
const timeoutErr = () => new Error('operation has timed out')

beforeEach(() => {
    handlers.clear()
    sent.length = 0
    socketObj.connected = undefined
    Element.prototype.scrollIntoView = vi.fn()
    useAuthStore.setState({ userId: 'me' } as never)
    vi.useFakeTimers()
})
afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

describe('ChatModal 전송 확인', () => {
    it('옛 Socket(기능 알림 없음)에는 예전처럼 한 번만 보낸다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        type('안녕')
        expect(sent).toHaveLength(1)
        expect(sent[0].payload).toEqual({ text: '안녕' })
        expect(sent[0].cb).toBeUndefined()
        expect(screen.queryByText('보내는 중')).toBeNull()
    })

    it('ack 가 오면 보내는 중 표시가 사라진다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true, lastSeq: 0 }))
        type('안녕')
        expect(screen.getByText('보내는 중')).toBeTruthy()
        const { payload, cb } = sent[0]
        const cid = (payload as { clientMessageId: string }).clientMessageId
        expect(cid).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
        act(() =>
            cb!(null, {
                ok: true,
                messageId: 'm1',
                seq: 1,
                clientMessageId: cid
            })
        )
        expect(screen.queryByText('보내는 중')).toBeNull()
        expect(screen.getAllByText('안녕')).toHaveLength(1)
    })

    it('세 번 모두 응답이 없으면 실패를 보이고, 다시 보내면 같은 id 로 보낸다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        type('늦게')
        for (let i = 0; i < 3; i++) {
            act(() => {
                sent[i].cb!(timeoutErr())
                vi.runOnlyPendingTimers()
            })
        }
        expect(sent).toHaveLength(3)
        const ids = sent.map(
            s => (s.payload as { clientMessageId: string }).clientMessageId
        )
        expect(new Set(ids).size).toBe(1)
        expect(screen.getByText('보내지 못했어요.')).toBeTruthy()

        fireEvent.click(screen.getByRole('button', { name: '다시 보내기' }))
        expect(sent).toHaveLength(4)
        expect(
            (sent[3].payload as { clientMessageId: string }).clientMessageId
        ).toBe(ids[0])
        act(() => sent[3].cb!(null, { ok: true, messageId: 'm9', seq: 1 }))
        expect(screen.queryByText('보내지 못했어요.')).toBeNull()
        expect(screen.getAllByText('늦게')).toHaveLength(1)
    })

    it('번호가 건너뛰면 빠진 메시지를 chat-sync 로 받아 순서대로 보인다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        const line = (seq: number, text: string) => ({
            messageId: `m${seq}`,
            roomId: 'r1',
            user: { userId: 'other', username: '친구' },
            text,
            createdAt: new Date().toISOString(),
            seq
        })
        act(() => fire('chat-message', line(1, '첫째')))
        act(() => fire('chat-message', line(3, '셋째')))
        const sync = sent.find(s => s.event === 'chat-sync')
        expect(sync?.payload).toEqual({ afterSeq: 1 })
        act(() =>
            sync!.cb!(null, { messages: [line(2, '둘째'), line(3, '셋째')] })
        )
        const log = screen.getByRole('log').textContent ?? ''
        expect(log.indexOf('첫째')).toBeLessThan(log.indexOf('둘째'))
        expect(log.indexOf('둘째')).toBeLessThan(log.indexOf('셋째'))
        expect(screen.getAllByText('셋째')).toHaveLength(1)
    })
    it('끊긴 동안 실패로 보인 메시지가 다시 붙은 뒤 서버에 있으면 보냄으로 바꾼다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        type('끊긴 사이')
        for (let i = 0; i < 3; i++) {
            act(() => {
                sent[i].cb!(timeoutErr())
                vi.runOnlyPendingTimers()
            })
        }
        expect(screen.getByText('보내지 못했어요.')).toBeTruthy()
        const cid = (sent[0].payload as { clientMessageId: string })
            .clientMessageId
        act(() => fire('disconnect'))
        act(() => fire('connect'))
        act(() => fire('chat-features', { ack: true }))
        act(() => {
            vi.advanceTimersByTime(1000)
        })
        const sync = sent.find(s => s.event === 'chat-sync')
        expect(sync?.payload).toEqual({ afterSeq: 0 })
        act(() =>
            sync!.cb!(null, {
                messages: [
                    {
                        messageId: 'm1',
                        roomId: 'r1',
                        user: { userId: 'me', username: '나' },
                        text: '끊긴 사이',
                        createdAt: new Date().toISOString(),
                        seq: 1,
                        clientMessageId: cid
                    }
                ]
            })
        )
        expect(screen.queryByText('보내지 못했어요.')).toBeNull()
        expect(screen.getAllByText('끊긴 사이')).toHaveLength(1)
    })

    it('끊기면 기능 알림을 다시 받을 때까지 예전처럼 한 번만 보낸다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        act(() => fire('disconnect'))
        act(() => fire('connect'))
        type('옛 서버')
        expect(sent[sent.length - 1]?.payload).toEqual({ text: '옛 서버' })
        expect(sent[sent.length - 1]?.cb).toBeUndefined()
    })
    it('끊긴 동안 쓴 메시지는 다시 붙은 뒤 서버 기능에 맞게 보낸다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        act(() => fire('disconnect'))
        socketObj.connected = false
        type('끊긴 뒤 쓴 말')
        expect(sent).toHaveLength(0)
        expect(screen.getByText('보내는 중')).toBeTruthy()
        socketObj.connected = true
        act(() => fire('connect'))
        act(() => fire('chat-features', { ack: true }))
        expect(sent).toHaveLength(1)
        expect(
            (sent[0].payload as { clientMessageId?: string }).clientMessageId
        ).toBeTruthy()
        act(() => sent[0].cb!(null, { ok: true, messageId: 'm1', seq: 1 }))
        expect(screen.queryByText('보내는 중')).toBeNull()
    })

    it('다시 붙은 서버가 옛 버전이면 기다리던 메시지를 예전처럼 한 번 보낸다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        act(() => fire('disconnect'))
        socketObj.connected = false
        type('옛 서버로')
        socketObj.connected = true
        act(() => fire('connect'))
        act(() => {
            vi.advanceTimersByTime(1000)
        })
        expect(sent).toHaveLength(1)
        expect(sent[0].payload).toEqual({ text: '옛 서버로' })
        expect(screen.queryByText('보내는 중')).toBeNull()
        expect(screen.getAllByText('옛 서버로')).toHaveLength(1)
    })
    it('끊긴 채 오래 못 붙으면 기다리던 메시지를 실패로 바꾼다', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => fire('chat-features', { ack: true }))
        act(() => fire('disconnect'))
        socketObj.connected = false
        type('못 붙음')
        act(() => {
            vi.advanceTimersByTime(15000)
        })
        expect(screen.getByText('보내지 못했어요.')).toBeTruthy()
        socketObj.connected = true
        act(() => fire('connect'))
        act(() => fire('chat-features', { ack: true }))
        expect(sent).toHaveLength(0)
    })
})
