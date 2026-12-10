// 같은 브라우저의 다른 탭이 대기실 소켓을 새로 여는지 알아챈다(C-FU2).
// Socket 은 한 사용자 소켓이 5개를 넘으면 가장 오래된 것을 끊는다(SC-1). 끊긴 탭이 스스로 다시 붙으면
// 다른 탭을 끊고, 그 탭이 또 붙는 연쇄가 났다. 새 Socket 은 끊기 전에 connection-replaced 를 보내지만,
// 그 이벤트가 없는 옛 Socket 에서도 연쇄를 멈추려고 탭끼리 BroadcastChannel 로 '방금 붙었다'를 알린다.
// 로그인은 탭끼리 같은 저장소를 쓰므로 같은 출처의 다른 탭은 같은 사용자다.

export const ROOM_TABS_CHANNEL = 'bmd-room-tabs'

/** 서버가 끊기 직전 이 시간 안에 다른 탭이 붙었으면 그 탭이 연결을 가져간 것으로 본다 */
export const OTHER_TAB_WINDOW_MS = 5_000

type RoomTabMessage = { type: 'room-open'; tabId: string; room: string }

type ChannelLike = {
    postMessage: (message: unknown) => void
    close: () => void
    onmessage: ((event: MessageEvent) => void) | null
}

export type RoomTabWatch = {
    /** 이 탭이 대기실에 붙는다(붙기 시작할 때와 붙었을 때 부른다) */
    announce: () => void
    /** 마지막으로 다른 탭이 (어느 대기실이든) 붙은 지 windowMs 안인가. 연결 상한은 사용자 전체라 방을 가리지 않는다 */
    otherTabOpened: (windowMs?: number) => boolean
    close: () => void
}

const isRoomTabMessage = (v: unknown): v is RoomTabMessage => {
    if (!v || typeof v !== 'object') return false
    const m = v as Partial<RoomTabMessage>
    return (
        m.type === 'room-open' &&
        typeof m.tabId === 'string' &&
        typeof m.room === 'string'
    )
}

const defaultChannel = (): ChannelLike | null =>
    typeof BroadcastChannel === 'function'
        ? new BroadcastChannel(ROOM_TABS_CHANNEL)
        : null

export function createRoomTabWatch({
    room,
    openChannel = defaultChannel,
    now = () => Date.now(),
    tabId = Math.random().toString(36).slice(2)
}: {
    room: string
    openChannel?: () => ChannelLike | null
    now?: () => number
    tabId?: string
}): RoomTabWatch {
    let channel: ChannelLike | null = null
    try {
        channel = openChannel()
    } catch {
        channel = null
    }
    let lastAt = -Infinity
    if (channel)
        channel.onmessage = event => {
            const data = event.data
            if (!isRoomTabMessage(data) || data.tabId === tabId) return
            lastAt = now()
        }
    return {
        announce: () => {
            try {
                channel?.postMessage({ type: 'room-open', tabId, room })
            } catch {
                // 닫힌 채널 등. 알리지 못해도 연결은 그대로 한다
            }
        },
        otherTabOpened: (windowMs = OTHER_TAB_WINDOW_MS) =>
            now() - lastAt <= windowMs,
        close: () => {
            if (!channel) return
            channel.onmessage = null
            channel.close()
            channel = null
        }
    }
}
