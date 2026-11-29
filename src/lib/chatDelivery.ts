// 대기실 채팅 전송 확인(ACK)과 순서(E2E-16, TC-D079).
// Socket 이 chat-features {ack:true} 를 보낸 경우에만 쓴다. 옛 Socket 은 ack 를 주지 않고
// 같은 id 를 알아보지 못해, 다시 보내면 메시지가 두 번 저장되기 때문이다.

export type ChatLine = {
    messageId: string
    roomId: string
    user: { userId: string | null; username: string }
    text?: string
    imageUrl?: string
    createdAt: string
    seq?: number
    clientMessageId?: string
    // 내가 보낸 줄의 상태. 없으면 보냄(또는 남이 보낸 줄)
    status?: 'sending' | 'failed'
}

export type ChatAck = {
    ok: boolean
    messageId?: string
    seq?: number
    createdAt?: string
    clientMessageId?: string
    reason?: string
}

export const ACK_TIMEOUT_MS = 5000
export const MAX_ATTEMPTS = 3
export const RATE_LIMIT_RETRY_MS = 1500

export const newClientMessageId = () => {
    const c = globalThis.crypto as Crypto | undefined
    if (c && typeof c.randomUUID === 'function') return c.randomUUID()
    return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

// 가장 큰 번호
export const maxSeq = (lines: ChatLine[], start = 0) =>
    lines.reduce(
        (m, l) => (typeof l.seq === 'number' && l.seq > m ? l.seq : m),
        start
    )

// 번호 순서로(번호 없는 줄은 받은 순서 그대로 뒤에). 같은 메시지는 하나만 남긴다
export const mergeLines = (base: ChatLine[], incoming: ChatLine[]) => {
    const out: ChatLine[] = []
    const seenId = new Set<string>()
    const seenClient = new Set<string>()
    for (const l of [...base, ...incoming]) {
        if (seenId.has(l.messageId)) continue
        if (l.clientMessageId && seenClient.has(l.clientMessageId)) {
            // 보내는 중이던 내 줄이 서버 기록으로 왔다: 서버 값으로 바꾼다
            const i = out.findIndex(
                o => o.clientMessageId === l.clientMessageId
            )
            if (i >= 0 && out[i].status && !l.status) out[i] = l
            continue
        }
        seenId.add(l.messageId)
        if (l.clientMessageId) seenClient.add(l.clientMessageId)
        out.push(l)
    }
    return out
        .map((l, i) => ({ l, i }))
        .sort((a, b) => {
            const sa = a.l.seq ?? Number.POSITIVE_INFINITY
            const sb = b.l.seq ?? Number.POSITIVE_INFINITY
            return sa === sb ? a.i - b.i : sa - sb
        })
        .map(x => x.l)
}

// 다시 받은 전체 기록(chat-messages)에 아직 못 보낸 내 줄을 남긴다
export const withPending = (history: ChatLine[], current: ChatLine[]) =>
    mergeLines(
        history,
        current.filter(l => l.status === 'sending' || l.status === 'failed')
    )

// ack 를 받은 내 줄을 서버 값으로
export const applyAck = (
    lines: ChatLine[],
    clientMessageId: string,
    ack: ChatAck
) =>
    lines.map(l =>
        l.clientMessageId === clientMessageId
            ? {
                  ...l,
                  messageId: ack.messageId ?? l.messageId,
                  seq: ack.seq ?? l.seq,
                  createdAt: ack.createdAt ?? l.createdAt,
                  status: undefined
              }
            : l
    )

export const setStatus = (
    lines: ChatLine[],
    clientMessageId: string,
    status: ChatLine['status']
) =>
    lines.map(l =>
        l.clientMessageId === clientMessageId ? { ...l, status } : l
    )

type AckSocket = {
    timeout?: (ms: number) => {
        emit: (
            event: string,
            payload: unknown,
            cb: (err: Error | null, res?: ChatAck) => void
        ) => void
    }
}

// 같은 id 로 최대 3번 보낸다. ack 가 오면 onAck, 끝내 안 되면 onFail
export function sendWithAck(
    socket: AckSocket,
    payload: { text: string; clientMessageId: string },
    onAck: (ack: ChatAck) => void,
    onFail: () => void,
    wait: (fn: () => void, ms: number) => void = (fn, ms) => {
        setTimeout(fn, ms)
    }
) {
    const attempt = (n: number) => {
        if (!socket.timeout) return onFail()
        socket
            .timeout(ACK_TIMEOUT_MS)
            .emit('chat-message', payload, (err, res) => {
                if (!err && res?.ok) return onAck(res)
                // 잘못된 입력은 다시 보내도 같다
                if (
                    !err &&
                    res &&
                    res.ok === false &&
                    res.reason !== 'rate-limited'
                )
                    return onFail()
                if (n >= MAX_ATTEMPTS) return onFail()
                wait(() => attempt(n + 1), err ? 0 : RATE_LIMIT_RETRY_MS)
            })
    }
    attempt(1)
}
