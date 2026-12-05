import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { Toast } from './Toast'
import {
    hasRoomConnectionBand,
    isBrowserOnline,
    subscribeBrowserOnline,
    subscribeRoomConnectionBand
} from '@/lib/networkStatus'

export const OFFLINE_MESSAGE =
    '인터넷 연결이 끊겼어요. 연결되면 자동으로 다시 불러올게요.'
export const BACK_ONLINE_MESSAGE = '다시 연결됐어요.'
const BACK_ONLINE_MS = 2000

/**
 * 연결이 끊긴 동안 화면 아래 안내 자리(토스트)에 떠 있는 안내(PW-04).
 * 화면마다 다른 '불러오지 못했어요' 대신 원인과 할 일을 한 곳에서 알려 준다.
 * 토스트 자리는 누름을 막지 않아 아래 화면을 그대로 쓸 수 있다.
 * 앱 틀(Layout) 밖에서 한 번만 그린다. 로그인처럼 Layout 을 쓰지 않는 화면에도 보인다.
 * 조율방은 위쪽 연결 띠가 같은 안내와 할 일(나가기·다시 시도)을 보여 주므로 여기서는 띄우지 않는다.
 * 안내 두 개가 위아래로 겹쳐 보이던 것을 막는다(C-FE14). 라우터 밖이라 경로 대신 띠가 있는지를 구독한다.
 */
export function OfflineNotice() {
    const online = useSyncExternalStore(
        subscribeBrowserOnline,
        isBrowserOnline,
        () => true
    )
    const inRoom = useSyncExternalStore(
        subscribeRoomConnectionBand,
        hasRoomConnectionBand,
        () => false
    )
    const [backOnline, setBackOnline] = useState(false)
    const wasOffline = useRef(!online)
    useEffect(() => {
        if (!online) {
            wasOffline.current = true
            setBackOnline(false)
            return
        }
        if (!wasOffline.current) return
        wasOffline.current = false
        setBackOnline(true)
        const timer = setTimeout(() => setBackOnline(false), BACK_ONLINE_MS)
        return () => clearTimeout(timer)
    }, [online])
    if (inRoom) return null
    const message = !online
        ? OFFLINE_MESSAGE
        : backOnline
          ? BACK_ONLINE_MESSAGE
          : null
    return <Toast open={Boolean(message)}>{message}</Toast>
}
