import { useEffect, useState } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import type { Socket } from 'socket.io-client'
import { io } from 'socket.io-client'
import { refresh } from '@/apis'
import { isTokenExpiring } from '@/apis/client'
import { useAuthStore } from '@/store/authStore'
import { wsUrlNow } from '@/lib/runtimeConfig'

// 자동 재연결 횟수(약 1·2·4·5·5…초 간격, 합쳐 40초 안팎). 넘기면 '다시 시도'를 보인다(ST-04)
const RECONNECT_ATTEMPTS = 10

// 로그인 여부·방·방 종류가 바뀔 때만 소켓을 새로 만든다. 연결은 리스너를 다 붙인 뒤에 한다(SocketProvider).
export function useRoomSocket({
    matchType,
    roomId,
    navigate,
    onNewSocket
}: {
    matchType: string | undefined
    roomId: string | undefined
    navigate: NavigateFunction
    /** 새 소켓을 만들기 직전에 부른다(단계 번호 초기화) */
    onNewSocket: () => void
}) {
    const [socket, setSocket] = useState<Socket | null>(null)
    // 토큰 값이 아니라 '있는가'만 본다. 갱신할 때마다 소켓을 새로 만들면 방에서 나갔다 들어온 것이 되어
    // 서버가 모두의 준비를 풀었다(ST-02). 새 토큰은 다음 (재)연결 때 auth 함수가 읽는다.
    // 다른 계정 토큰으로 바뀌면 client.ts 가 페이지를 다시 불러오므로 같은 소켓을 다른 사람이 쓰지 않는다.
    const hasToken = useAuthStore(state => Boolean(state.accessToken))

    // token이 설정된 후에 socket 생성
    useEffect(() => {
        if (!hasToken) {
            // 보안 S2: refresh 토큰은 쿠키에만 있어 Client가 유무를 알 수 없다. 먼저 갱신해 보고
            // 실제로 실패했을 때만 나간다. 성공하면 client.ts가 새 접근 토큰을 넣고 이 effect가 다시 돈다.
            let active = true
            refresh().catch(() => {
                if (active) navigate('/')
            })
            return () => {
                active = false
            }
        }
        // 서버 주소는 배포가 주는 runtime-config.json 에서 먼저 읽는다(C-FU1). 못 읽으면 env 값.
        // 읽는 사이 방을 나가면(정리 함수) 소켓을 만들지 않는다.
        let disposed = false
        let s: Socket | null = null
        const create = (base: string) => {
            if (disposed) return
            onNewSocket()
            s = io(`${base}/${matchType}`, {
                query: { roomId: roomId || '' },
                reconnectionAttempts: RECONNECT_ATTEMPTS,
                // Socket 은 연결되자마자 첫 상태(initial-state-response·chat-messages)를 보낸다.
                // 리스너를 붙이기 전에 연결되면 그 상태를 놓쳐 대기실이 '0명'으로 남는다.
                // 그래서 바로 연결하지 않고, 리스너를 다 붙인 뒤 connect() 한다.
                autoConnect: false,
                // 연결·재연결할 때마다 불린다. 그래서 늘 최신 토큰을 보낸다(ST-02).
                // 곧 만료될 토큰이면 먼저 갱신한다(갱신은 client.ts 에서 한 번만 나간다). 서버는 토큰이 만료되면
                // 연결을 닫으므로, 이렇게 하면 다시 붙을 때 만료 토큰으로 거절당하는 한 바퀴를 줄인다.
                auth: cb => {
                    const token = useAuthStore.getState().accessToken
                    if (!token || !isTokenExpiring(token)) {
                        cb({ token })
                        return
                    }
                    refresh()
                        .catch(() => undefined)
                        .then(() =>
                            cb({ token: useAuthStore.getState().accessToken })
                        )
                }
            })
            setSocket(s)
        }
        const base = wsUrlNow()
        if (typeof base === 'string') create(base)
        else void base.then(create)

        return () => {
            disposed = true
            s?.removeAllListeners()
            s?.close()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hasToken, roomId, matchType]) // 로그인 여부·방이 바뀔 때만 새로 만든다(토큰 갱신은 그대로 둔다)

    return socket
}
