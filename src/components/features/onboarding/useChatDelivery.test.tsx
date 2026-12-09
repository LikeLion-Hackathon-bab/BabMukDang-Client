import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Socket } from 'socket.io-client'
import { createSocketEvents } from '@/test/fakeSocket'
import { useChatDelivery } from './useChatDelivery'

// C-CQ8: 화면 없이 훅만으로 보내기·ack·받기·구독 해제가 된다
type AckCb = (err: Error | null, res?: unknown) => void

function setup() {
    const events = createSocketEvents()
    const sent: { event: string; payload: unknown; cb?: AckCb }[] = []
    const socket = {
        on: events.on,
        off: events.off,
        emit: (event: string, payload: unknown) => {
            sent.push({ event, payload })
        },
        timeout: () => ({
            emit: (event: string, payload: unknown, cb: AckCb) => {
                sent.push({ event, payload, cb })
            }
        })
    } as unknown as Socket
    const hook = renderHook(() =>
        useChatDelivery({ socket, initial: [], roomId: 'r1', userId: 'me' })
    )
    return { ...events, sent, hook }
}

describe('useChatDelivery', () => {
    it('ack 서버면 보내는 중으로 그렸다가 ack 를 받으면 서버 번호로 바꾼다', () => {
        const { fire, sent, hook } = setup()
        act(() => fire('chat-features', { ack: true, lastSeq: 0 }))
        act(() => hook.result.current.send('안녕'))
        expect(hook.result.current.messages).toHaveLength(1)
        expect(hook.result.current.messages[0].status).toBe('sending')
        const { cb, payload } = sent[0]
        const cid = (payload as { clientMessageId: string }).clientMessageId
        act(() =>
            cb!(null, {
                ok: true,
                messageId: 'm1',
                seq: 1,
                clientMessageId: cid
            })
        )
        expect(hook.result.current.messages[0].status).toBeUndefined()
        expect(hook.result.current.messages[0].messageId).toBe('m1')
    })

    it('받은 줄은 같은 것이 두 번 와도 한 줄이고, 내리면 구독을 푼다', () => {
        const { fire, handlers, hook } = setup()
        const line = {
            messageId: 'x1',
            roomId: 'r1',
            user: { userId: 'u2', username: '친구' },
            text: '반가워',
            createdAt: '2026-12-09T12:00:00'
        }
        act(() => fire('chat-message', line))
        act(() => fire('chat-message', line))
        expect(hook.result.current.messages).toHaveLength(1)
        hook.unmount()
        expect(handlers.get('chat-message')).toEqual([])
        expect(handlers.get('chat-features')).toEqual([])
    })
})
