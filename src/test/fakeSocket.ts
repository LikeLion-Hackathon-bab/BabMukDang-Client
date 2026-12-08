// 시험용 socket.io 대역의 이벤트 부분. 붙인 핸들러를 기억하고, 시험이 서버 이벤트를 직접 일으킨다.
// 소켓 객체 모양(connect·emit 등)은 시험마다 달라서 각 시험이 이 위에 만든다.
type Handler = (...args: unknown[]) => void

export function createSocketEvents() {
    const handlers = new Map<string, Handler[]>()
    return {
        handlers,
        on: (event: string, handler: Handler) => {
            handlers.set(event, [...(handlers.get(event) ?? []), handler])
        },
        off: (event: string, handler: Handler) => {
            handlers.set(
                event,
                (handlers.get(event) ?? []).filter(h => h !== handler)
            )
        },
        /** 서버가 event 를 보낸 것처럼 붙은 핸들러를 붙인 순서로 부른다 */
        fire: (event: string, ...args: unknown[]) => {
            for (const h of handlers.get(event) ?? []) h(...args)
        }
    }
}
