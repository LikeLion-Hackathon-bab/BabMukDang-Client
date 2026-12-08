import { useCallback, useEffect, useState, type RefObject } from 'react'
import type { NavigateFunction } from 'react-router-dom'
import type { Socket } from 'socket.io-client'
import { refresh } from '@/apis'
import { isTokenExpiring } from '@/apis/client'
import { BANNER_DELAY_MS } from '@/components/features/onboarding/RoomConnectionBanner'
import { isDeniedConnectError } from '@/lib/roomNotice'
import { linkStateOf, restoreRetryDelay } from '@/lib/roomSocketState'
import { useAuthStore } from '@/store/authStore'
import { createSubscriber } from './subscribe'

const RESTORE_RETRY_MAX = 5
// 서버가 끊은 연결(io server disconnect)은 socket.io 가 다시 붙지 않는다. 우리가 붙되, 안정되기 전 이만큼 넘게
// 다시 끊기면(중복 접속 정리 등) 그만두고 '연결하지 못했어요'를 보인다(ST-03)
const SERVER_DROP_RETRY_MAX = 2
// 다시 붙은 뒤 이만큼 붙어 있으면 위 횟수를 처음부터 센다
const STABLE_CONNECTION_MS = 10_000

// 연결 관리: 거절·끊김 뒤 다시 붙기와 위쪽 띠에 보일 연결 상태(ST-03·ST-04).
// 방 이벤트(useRoomEvents)보다 먼저 리스너를 붙인다.
export function useRoomConnection({
    socket,
    matchType,
    navigate,
    stageRef
}: {
    socket: Socket | null
    matchType: string | undefined
    navigate: NavigateFunction
    stageRef: RefObject<string>
}) {
    const [connectionFailed, setConnectionFailed] = useState(false)
    // 다시 연결해도 안 되는 거절(대기실 멤버 아님, 잘못된 토큰). 다시 연결 대신 홈으로 안내한다(CE-29)
    const [connectionDenied, setConnectionDenied] = useState(false)
    // online 이 아니면 단계 화면·채팅을 잠그고 위쪽 띠로 알린다
    const [online, setOnline] = useState(false)
    const [retrying, setRetrying] = useState(false)
    const [backOnline, setBackOnline] = useState(false)
    // 한 번이라도 붙었는지. 처음 붙는 중이면 '끊겼어요' 대신 '연결하는 중'이라고 말한다
    const [everOnline, setEverOnline] = useState(false)

    useEffect(() => {
        if (!socket) return
        // 새 소켓은 아직 붙지 않았다(토큰·방이 바뀌어 새로 만든 경우)
        setOnline(Boolean(socket.connected))
        const { on, onDispose, dispose } = createSubscriber(socket)
        // 재시작 뒤 Redis 복원 전이면 Socket 이 'restore-pending'(retryable)으로 거절한다.
        // 미들웨어 거절은 socket.io 가 스스로 다시 붙지 않으므로 1·2·4·5·5초 간격으로 5번까지 다시 연결한다(§3, FU-7).
        let restoreRetries = 0
        let restoreTimer: ReturnType<typeof setTimeout> | undefined
        // 이번 거절 뒤 우리가 다시 붙기로 했는지(restore-pending). 아래 연결 상태 리스너가 읽는다
        let restoreScheduled = false
        // 정리된 뒤(방을 나감 등)에는 갱신이 늦게 끝나도 닫힌 소켓을 다시 열지 않는다
        let disposed = false
        onDispose(() => {
            disposed = true
            clearTimeout(restoreTimer)
        })
        on('connect_error', (err?: Error & { data?: { reason?: string } }) => {
            restoreScheduled = false
            if (
                err?.data?.reason === 'restore-pending' &&
                restoreRetries < RESTORE_RETRY_MAX
            ) {
                const delay = restoreRetryDelay(restoreRetries)
                restoreRetries += 1
                restoreScheduled = true
                clearTimeout(restoreTimer)
                restoreTimer = setTimeout(() => {
                    if (!disposed) socket.connect()
                }, delay)
                return
            }
            // 끝난 방(재시작 뒤 finish 화면 재접속 등): 결과는 Spring 에 있으므로 내 밥약으로 보낸다
            // (contracts/socket-followups.md §3)
            // Socket 이 두 번 재시작돼 표시가 사라지면 finish 화면 재접속은 Forbidden 으로 온다(같은 처리, 권장 보완)
            const finishedForbidden =
                stageRef.current === 'finish' &&
                /not a room member/i.test(err?.message ?? '')
            if (err?.data?.reason === 'room-finished' || finishedForbidden) {
                socket.disconnect()
                navigate('/meeting', { replace: true })
                return
            }
            setConnectionFailed(true)
            // 만료된 토큰으로 거절됐으면 갱신한 뒤 한 번 다시 붙는다. 소켓은 새로 만들지 않고,
            // auth 함수가 새 토큰을 읽는다(ST-02). 미들웨어 거절은 socket.io 가 스스로 다시 붙지 않는다.
            const token = useAuthStore.getState().accessToken
            const expiring = Boolean(token && isTokenExpiring(token))
            setConnectionDenied(isDeniedConnectError(err?.message, expiring))
            if (token && expiring)
                refresh()
                    .then(() => {
                        if (disposed) return
                        if (!socket.connected && !socket.active)
                            socket.connect()
                    })
                    .catch(() => {})
        })
        on('connect', () => {
            restoreRetries = 0
            setConnectionFailed(false)
            setConnectionDenied(false)
        })
        // 연결 상태(ST-03·ST-04). 위 connect·connect_error 처리 뒤에 돈다
        let everConnected = false
        let hadOutage = false
        // 끊긴 시각. 띠가 뜨기 전(0.8초 안)에 다시 붙었으면 '다시 연결됐어요'도 보이지 않는다
        let outageAt = 0
        let serverDrops = 0
        let stableTimer: ReturnType<typeof setTimeout> | undefined
        let backTimer: ReturnType<typeof setTimeout> | undefined
        let alive = true
        onDispose(() => {
            alive = false
            clearTimeout(stableTimer)
            clearTimeout(backTimer)
        })
        on('connect', () => {
            setOnline(true)
            setEverOnline(true)
            setRetrying(false)
            if (hadOutage && Date.now() - outageAt >= BANNER_DELAY_MS) {
                // 서버는 연결되자마자 방 상태(단계·선택·참가자·채팅)를 다시 보낸다. 화면은 그 값으로 맞춘다
                setBackOnline(true)
                clearTimeout(backTimer)
                backTimer = setTimeout(() => setBackOnline(false), 2000)
            }
            everConnected = true
            hadOutage = false
            clearTimeout(stableTimer)
            stableTimer = setTimeout(() => {
                serverDrops = 0
            }, STABLE_CONNECTION_MS)
        })
        on('disconnect', (reason?: string) => {
            setOnline(false)
            setBackOnline(false)
            clearTimeout(stableTimer)
            // 우리가 끊은 것(나가기·다시 검색하기)은 알리지 않는다
            if (reason === 'io client disconnect') return
            hadOutage = true
            outageAt = Date.now()
            // 망 끊김·서버 재시작은 socket.io 가 스스로 다시 붙는다
            if (reason !== 'io server disconnect') {
                setRetrying(true)
                return
            }
            // 서버가 끊은 연결은 아무도 다시 붙지 않아, 고른 값이 버퍼에만 쌓였다(ST-03). 우리가 붙는다
            serverDrops += 1
            if (serverDrops > SERVER_DROP_RETRY_MAX) {
                setRetrying(false)
                setConnectionFailed(true)
                return
            }
            setRetrying(true)
            const token = useAuthStore.getState().accessToken
            const ready =
                token && isTokenExpiring(token)
                    ? refresh().catch(() => undefined)
                    : Promise.resolve()
            void ready.then(() => {
                if (alive && socket.disconnected) socket.connect()
            })
        })
        on('connect_error', () => {
            setOnline(false)
            if (everConnected && !hadOutage) {
                hadOutage = true
                outageAt = Date.now()
            }
            // socket.io 가 다시 시도할 예정(active)이거나, restore-pending·만료 토큰 갱신 뒤 우리가 다시 붙을 예정이면
            // '다시 연결하는 중'. 그 밖의 거절만 '연결하지 못했어요'
            const token = useAuthStore.getState().accessToken
            setRetrying(
                Boolean(socket.active) ||
                    restoreScheduled ||
                    Boolean(token && isTokenExpiring(token))
            )
        })
        // 자동 재연결 횟수를 다 썼다
        const manager = socket.io as Socket['io'] | undefined
        const onGiveUp = () => {
            setRetrying(false)
            setConnectionFailed(true)
        }
        manager?.on?.('reconnect_failed', onGiveUp)
        onDispose(() => manager?.off?.('reconnect_failed', onGiveUp))
        return dispose
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [socket, matchType])

    // '다시 시도': 자동 재연결을 다 쓴 뒤나 서버가 거절한 뒤 한 번 더 붙는다
    const retryConnection = useCallback(() => {
        if (!socket) return
        setConnectionFailed(false)
        setRetrying(true)
        socket.connect()
    }, [socket])

    return {
        online,
        linkState: linkStateOf({
            hasSocket: Boolean(socket),
            connectionFailed,
            connectionDenied,
            online,
            backOnline,
            retrying,
            everOnline
        }),
        retryConnection
    }
}
