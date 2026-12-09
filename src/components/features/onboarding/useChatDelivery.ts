import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { isChatPayload } from '@/lib/roomNotice'
import {
    ACK_TIMEOUT_MS,
    MAX_ATTEMPTS,
    applyAck,
    maxSeq,
    mergeLines,
    newClientMessageId,
    sendWithAck,
    setStatus,
    withPending,
    type ChatAck,
    type ChatLine
} from '@/lib/chatDelivery'

type ChatMessageDto = ChatLine

/**
 * 대기실 채팅의 보내기·받기(C-CQ8). 화면(ChatModal)은 입력·스크롤·그리기만 맡는다.
 * - 서버가 chat-features 로 ack 를 알리면 같은 id 로 다시 보내기(sendWithAck)와 번호(seq) 이어 받기를 한다.
 * - 끊긴 동안 쓴 줄은 기다렸다가 다시 붙으면 보낸다. 오래 못 붙으면 '보내지 못했어요'로 바꾼다.
 * - 계산은 lib/chatDelivery.ts 순수 함수에 있다. 여기는 소켓 구독과 상태만 둔다.
 */
export function useChatDelivery({
    socket,
    initial,
    roomId,
    userId
}: {
    socket: Socket | null
    /** 처음 그릴 기록(SocketContext 가 받은 chat-messages) */
    initial: ChatMessageDto[] | undefined
    roomId: string
    userId: string | null
}) {
    const [messages, setMessages] = useState<ChatMessageDto[]>(initial || [])
    // Socket 이 ack·같은 id 알아보기를 하는지(chat-features). 옛 Socket 이면 예전처럼 한 번만 보낸다
    const ackRef = useRef(false)
    const lastSeqRef = useRef(0)
    // 끊긴 동안 쓴 메시지. 다시 붙어 서버 기능을 안 뒤에 보낸다(옛 서버면 예전처럼, 새 서버면 ack 로)
    const waitingRef = useRef<{ text: string; clientMessageId: string }[]>([])
    const deliver = (text: string, clientMessageId: string) => {
        if (!socket) return
        if (socket.connected === false) {
            waitingRef.current.push({ text, clientMessageId })
            // 오래 못 붙으면 '보내지 못했어요'로 바꿔 다시 보내기를 고를 수 있게 한다
            setTimeout(() => {
                const i = waitingRef.current.findIndex(
                    w => w.clientMessageId === clientMessageId
                )
                if (i < 0) return
                waitingRef.current.splice(i, 1)
                setMessages(prev => setStatus(prev, clientMessageId, 'failed'))
            }, ACK_TIMEOUT_MS * MAX_ATTEMPTS)
            return
        }
        if (!ackRef.current) {
            socket.emit('chat-message', { text })
            return
        }
        sendWithAck(
            socket,
            { text, clientMessageId },
            (ack: ChatAck) => {
                if (typeof ack.seq === 'number')
                    lastSeqRef.current = Math.max(lastSeqRef.current, ack.seq)
                setMessages(prev => applyAck(prev, clientMessageId, ack))
            },
            () =>
                setMessages(prev => setStatus(prev, clientMessageId, 'failed'))
        )
    }
    const deliverRef = useRef(deliver)
    deliverRef.current = deliver
    // 내 줄을 먼저 그리고 보낸다. ack 를 쓰는 서버거나 끊긴 동안이면 '보내는 중'으로 둔다
    const send = (text: string) => {
        const clientMessageId = newClientMessageId()
        const message: ChatMessageDto = {
            messageId: `local-${clientMessageId}`,
            roomId,
            user: {
                userId: userId,
                username: '나'
            },
            text,
            createdAt: new Date().toISOString(),
            clientMessageId,
            status:
                ackRef.current || socket?.connected === false
                    ? 'sending'
                    : undefined
        }
        setMessages(prev => [...prev, message])
        deliver(text, clientMessageId)
    }
    // 보내지 못한 줄을 같은 id 로 다시 보낸다(서버가 이미 받았으면 하나로 처리한다)
    const retry = (message: ChatMessageDto) => {
        if (!message.clientMessageId || !message.text) return
        setMessages(prev =>
            setStatus(prev, message.clientMessageId!, 'sending')
        )
        deliver(message.text, message.clientMessageId)
    }
    useEffect(() => {
        if (!socket) return
        // 오류 본문({ok:false})이나 user 가 없는 값은 채팅 줄로 넣지 않는다. 넣으면 그릴 때 화면이 깨진다(CE-07)
        // 번호가 건너뛰면(받지 못한 메시지) 그 뒤 것을 다시 받는다
        const syncAfter = (afterSeq: number) => {
            socket
                .timeout?.(5000)
                .emit(
                    'chat-sync',
                    { afterSeq },
                    (err: Error | null, res?: { messages?: unknown }) => {
                        if (err || !Array.isArray(res?.messages)) return
                        const got = res.messages.filter(
                            isChatPayload
                        ) as ChatMessageDto[]
                        lastSeqRef.current = maxSeq(got, lastSeqRef.current)
                        setMessages(prev => mergeLines(prev, got))
                    }
                )
        }
        const handleChatMessage = (message: unknown) => {
            if (!isChatPayload(message)) return
            const line = message as ChatMessageDto
            if (ackRef.current && typeof line.seq === 'number') {
                if (line.seq > lastSeqRef.current + 1)
                    syncAfter(lastSeqRef.current)
                lastSeqRef.current = Math.max(lastSeqRef.current, line.seq)
            }
            // 같은 메시지가 두 번 와도 한 줄만 보인다
            setMessages(prev => mergeLines(prev, [line]))
        }
        const handleChatMessages = (messages: unknown) => {
            if (!Array.isArray(messages)) return
            const history = messages.filter(isChatPayload) as ChatMessageDto[]
            lastSeqRef.current = maxSeq(history)
            setMessages(prev => withPending(history, prev))
        }
        const flushWaiting = () => {
            const waiting = waitingRef.current
            waitingRef.current = []
            for (const w of waiting) {
                if (ackRef.current)
                    deliverRef.current(w.text, w.clientMessageId)
                else {
                    socket.emit('chat-message', { text: w.text })
                    setMessages(prev =>
                        setStatus(prev, w.clientMessageId, undefined)
                    )
                }
            }
        }
        const handleFeatures = (data?: { ack?: unknown }) => {
            ackRef.current = data?.ack === true
            if (ackRef.current) flushWaiting()
        }
        // 다시 붙은 서버가 옛 버전일 수 있다. 기능 알림을 다시 받을 때까지 예전 방식으로 보낸다
        let resync: ReturnType<typeof setTimeout> | undefined
        const handleDisconnect = () => {
            ackRef.current = false
            clearTimeout(resync)
        }
        // 끊긴 동안 쌓였던 전송은 다시 붙을 때 서버로 간다. 그 답은 이미 시간이 지나 버려지므로
        // 잠시 뒤 빠진 메시지를 다시 받아 '보내는 중'·'보내지 못했어요'를 서버 기록으로 바꾼다
        const handleConnect = () => {
            clearTimeout(resync)
            resync = setTimeout(() => {
                if (ackRef.current) syncAfter(lastSeqRef.current)
                // 기능 알림이 없으면 옛 서버다. 기다리던 메시지를 예전처럼 보낸다
                else flushWaiting()
            }, 1000)
        }
        socket.on('chat-message', handleChatMessage)
        socket.on('chat-messages', handleChatMessages)
        socket.on('chat-features', handleFeatures)
        socket.on('disconnect', handleDisconnect)
        socket.on('connect', handleConnect)
        return () => {
            clearTimeout(resync)
            socket.off('disconnect', handleDisconnect)
            socket.off('connect', handleConnect)
            socket.off('chat-message', handleChatMessage)
            socket.off('chat-messages', handleChatMessages)
            socket.off('chat-features', handleFeatures)
        }
    }, [socket])

    return { messages, send, retry }
}
