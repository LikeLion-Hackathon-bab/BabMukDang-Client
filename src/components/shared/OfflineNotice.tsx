import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { onlineManager } from '@tanstack/react-query'

import { Toast } from './Toast'

const subscribe = (cb: () => void) => onlineManager.subscribe(cb)
const isOnline = () => onlineManager.isOnline()

export const OFFLINE_MESSAGE =
    '인터넷 연결이 끊겼어요. 연결되면 자동으로 다시 불러올게요.'
export const BACK_ONLINE_MESSAGE = '다시 연결됐어요.'
const BACK_ONLINE_MS = 2000

/**
 * 연결이 끊긴 동안 화면 아래 안내 자리(토스트)에 떠 있는 안내(PW-04).
 * 화면마다 다른 '불러오지 못했어요' 대신 원인과 할 일을 한 곳에서 알려 준다.
 * 토스트 자리는 누름을 막지 않아 아래 화면을 그대로 쓸 수 있다.
 * 앱 틀(Layout) 밖에서 한 번만 그린다. 로그인·조율방처럼 Layout 을 쓰지 않는 화면에도 보인다.
 */
export function OfflineNotice() {
    const online = useSyncExternalStore(subscribe, isOnline, () => true)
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
    const message = !online
        ? OFFLINE_MESSAGE
        : backOnline
          ? BACK_ONLINE_MESSAGE
          : null
    return <Toast open={Boolean(message)}>{message}</Toast>
}
