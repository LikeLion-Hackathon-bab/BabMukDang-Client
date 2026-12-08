import { useEffect, useLayoutEffect, useRef } from 'react'
import type { Socket } from 'socket.io-client'

/**
 * 소켓 서버 이벤트 하나를 듣는다. 화면마다 반복하던
 * `if (!socket) return; socket.on(e, h); return () => socket.off(e, h)` effect 를 대신한다(CQ-15).
 * - 소켓이 바뀌면(새로고침·토큰 갱신으로 다시 만듦) 새 소켓에 다시 붙이고, 이전 소켓에서는 이 핸들러만 뗀다.
 * - handler 는 ref 로 들고 있어 렌더마다 바뀌어도 다시 구독하지 않고, 이벤트가 오면 가장 최근 handler 를 부른다.
 * - T 는 이 이벤트로 오는 데이터 모양. 서버가 다른 모양을 보낼 수 있으면 handler 안에서 검사한다.
 */
export function useSocketEvent<T = unknown>(
    socket: Socket | null | undefined,
    event: string,
    handler: (data: T) => void
) {
    const handlerRef = useRef(handler)
    useLayoutEffect(() => {
        handlerRef.current = handler
    })
    useEffect(() => {
        if (!socket) return
        const listener = (data: T) => handlerRef.current(data)
        socket.on(event, listener)
        return () => {
            socket.off(event, listener)
        }
    }, [socket, event])
}
