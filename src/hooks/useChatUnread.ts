import { useEffect, useRef, useState } from 'react'
import type { Socket } from 'socket.io-client'
import { isChatPayload } from '@/lib/roomNotice'
import { displayName, type RoomPerson } from '@/lib/roomPeople'

/** 미리보기는 이 간격(ms)에 한 번만. 몰려 오면 그사이 온 마지막 메시지만 보인다 */
export const CHAT_PREVIEW_GAP_MS = 10_000
/** 미리보기를 보이는 시간(ms) */
export const CHAT_PREVIEW_MS = 2_500

type Line = {
    user: { userId: string | number; username?: string }
    text?: string
}

/**
 * 채팅 창이 닫혀 있는 동안 친구가 보낸 메시지 수와 짧은 미리보기.
 * 내 메시지는 세지 않는다. 창을 열면 둘 다 비운다.
 */
export function useChatUnread({
    socket,
    isOpen,
    myId,
    people
}: {
    socket: Socket | null | undefined
    isOpen: boolean
    myId: string | number | null | undefined
    people: RoomPerson[]
}) {
    const [unread, setUnread] = useState(0)
    const [preview, setPreview] = useState<string | null>(null)
    const openRef = useRef(isOpen)
    openRef.current = isOpen
    const peopleRef = useRef(people)
    peopleRef.current = people
    const myIdRef = useRef(myId)
    myIdRef.current = myId
    const lastShownRef = useRef(0)
    const queuedRef = useRef<string | null>(null)
    const hideRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
    const flushRef = useRef<ReturnType<typeof setTimeout> | undefined>(
        undefined
    )

    useEffect(() => {
        if (isOpen) {
            setUnread(0)
            setPreview(null)
            queuedRef.current = null
            clearTimeout(flushRef.current)
        }
    }, [isOpen])

    useEffect(() => {
        if (!socket) return
        const show = (text: string) => {
            lastShownRef.current = Date.now()
            setPreview(text)
            clearTimeout(hideRef.current)
            hideRef.current = setTimeout(
                () => setPreview(null),
                CHAT_PREVIEW_MS
            )
        }
        const onMessage = (message: unknown) => {
            if (openRef.current || !isChatPayload(message)) return
            const line = message as Line
            if (String(line.user.userId) === String(myIdRef.current)) return
            setUnread(n => n + 1)
            const text = `${displayName(peopleRef.current, line.user.userId, line.user.username)}: ${line.text ?? ''}`
            const wait = lastShownRef.current + CHAT_PREVIEW_GAP_MS - Date.now()
            if (wait <= 0) {
                show(text)
                return
            }
            // 간격 안에 또 오면 마지막 것만 기억했다가 간격이 지나면 보인다
            queuedRef.current = text
            clearTimeout(flushRef.current)
            flushRef.current = setTimeout(() => {
                const queued = queuedRef.current
                queuedRef.current = null
                if (queued && !openRef.current) show(queued)
            }, wait)
        }
        socket.on('chat-message', onMessage)
        return () => {
            socket.off('chat-message', onMessage)
        }
    }, [socket])

    useEffect(
        () => () => {
            clearTimeout(hideRef.current)
            clearTimeout(flushRef.current)
        },
        []
    )
    return { unread, preview }
}
