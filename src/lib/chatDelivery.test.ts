import { describe, expect, it, vi } from 'vitest'
import {
    applyAck,
    maxSeq,
    mergeLines,
    sendWithAck,
    withPending,
    type ChatAck,
    type ChatLine
} from './chatDelivery'

const line = (
    id: string,
    seq?: number,
    extra: Partial<ChatLine> = {}
): ChatLine => ({
    messageId: id,
    roomId: 'r',
    user: { userId: '1', username: 'a' },
    text: id,
    createdAt: '2026-11-29T00:00:00Z',
    seq,
    ...extra
})

describe('채팅 순서와 중복', () => {
    it('번호 순서로 합치고 같은 메시지는 하나만 남긴다', () => {
        const merged = mergeLines(
            [line('m1', 1), line('m3', 3)],
            [line('m2', 2), line('m3', 3)]
        )
        expect(merged.map(l => l.messageId)).toEqual(['m1', 'm2', 'm3'])
        expect(maxSeq(merged)).toBe(3)
    })

    it('다시 받은 기록에 아직 못 보낸 내 줄은 남기고, 이미 저장된 줄은 서버 값으로 바꾼다', () => {
        const mine = line('local-1', undefined, {
            clientMessageId: 'c1',
            status: 'sending'
        })
        const failed = line('local-2', undefined, {
            clientMessageId: 'c2',
            status: 'failed'
        })
        const history = [
            line('m1', 1),
            line('m2', 2, { clientMessageId: 'c1' })
        ]
        const merged = withPending(history, [mine, failed])
        expect(merged.map(l => [l.messageId, l.status])).toEqual([
            ['m1', undefined],
            ['m2', undefined],
            ['local-2', 'failed']
        ])
    })

    it('ack 를 받으면 번호·서버 id 로 바꾸고 보내는 중 표시를 지운다', () => {
        const out = applyAck(
            [
                line('local', undefined, {
                    clientMessageId: 'c1',
                    status: 'sending'
                })
            ],
            'c1',
            { ok: true, messageId: 'm9', seq: 9 }
        )
        expect(out[0]).toEqual(
            expect.objectContaining({
                messageId: 'm9',
                seq: 9,
                status: undefined
            })
        )
    })
})

describe('같은 id 로 다시 보내기', () => {
    const socketWith = (answers: Array<[Error | null, ChatAck?]>) => {
        const sent: unknown[] = []
        return {
            sent,
            socket: {
                timeout: () => ({
                    emit: (
                        _ev: string,
                        payload: unknown,
                        cb: (e: Error | null, r?: ChatAck) => void
                    ) => {
                        sent.push(payload)
                        const [e, r] = answers.shift() ?? [new Error('timeout')]
                        cb(e, r)
                    }
                })
            }
        }
    }
    const now = (fn: () => void) => fn()

    it('ack 가 늦으면 같은 id 로 다시 보내고, 받으면 끝낸다', () => {
        const { socket, sent } = socketWith([
            [new Error('operation has timed out')],
            [null, { ok: true, messageId: 'm1', seq: 1 }]
        ])
        const onAck = vi.fn()
        const onFail = vi.fn()
        sendWithAck(
            socket,
            { text: '안녕', clientMessageId: 'c1' },
            onAck,
            onFail,
            now
        )
        expect(sent).toEqual([
            { text: '안녕', clientMessageId: 'c1' },
            { text: '안녕', clientMessageId: 'c1' }
        ])
        expect(onAck).toHaveBeenCalledWith({
            ok: true,
            messageId: 'm1',
            seq: 1
        })
        expect(onFail).not.toHaveBeenCalled()
    })

    it('3번 다 안 되면 실패로 표시한다', () => {
        const { socket, sent } = socketWith([])
        const onFail = vi.fn()
        sendWithAck(
            socket,
            { text: 'x', clientMessageId: 'c2' },
            vi.fn(),
            onFail,
            now
        )
        expect(sent).toHaveLength(3)
        expect(onFail).toHaveBeenCalledTimes(1)
    })

    it('잘못된 입력은 다시 보내지 않고, 속도 제한은 잠시 뒤 다시 보낸다', () => {
        const bad = socketWith([[null, { ok: false, reason: 'invalid' }]])
        const onFail = vi.fn()
        sendWithAck(
            bad.socket,
            { text: ' ', clientMessageId: 'c3' },
            vi.fn(),
            onFail,
            now
        )
        expect(bad.sent).toHaveLength(1)
        expect(onFail).toHaveBeenCalled()

        const limited = socketWith([
            [null, { ok: false, reason: 'rate-limited' }],
            [null, { ok: true, messageId: 'm2', seq: 2 }]
        ])
        const waits: number[] = []
        const onAck = vi.fn()
        sendWithAck(
            limited.socket,
            { text: 'y', clientMessageId: 'c4' },
            onAck,
            vi.fn(),
            (fn, ms) => {
                waits.push(ms)
                fn()
            }
        )
        expect(waits).toEqual([1500])
        expect(onAck).toHaveBeenCalled()
    })
})
