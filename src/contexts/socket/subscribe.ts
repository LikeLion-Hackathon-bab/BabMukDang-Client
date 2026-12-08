import type { Socket } from 'socket.io-client'

// 붙인 핸들러만 뗄 수 있게 떼는 함수를 모은다. removeAllListeners 는 같은 소켓에서 matchType 만 바뀌어도
// 페이지(OnboardingLayout·각 단계)가 붙인 리스너까지 지웠다(client-stability 제안 3).
export function createSubscriber(socket: Socket) {
    const offs: (() => void)[] = []
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const on = (event: string, handler: (...args: any[]) => void) => {
        socket.on(event, handler)
        offs.push(() => socket.off(event, handler))
    }
    return {
        on,
        /** 정리할 때 같이 할 일(타이머 지우기 등) */
        onDispose: (fn: () => void) => offs.push(fn),
        dispose: () => offs.forEach(off => off())
    }
}
