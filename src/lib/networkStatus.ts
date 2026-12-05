import { onlineManager } from '@tanstack/react-query'

/*
 * 연결 상태를 TanStack Query 에 알린다(PW-04).
 * TanStack Query v5 의 onlineManager 는 처음에 '연결됨'으로 시작하고 navigator.onLine 을 읽지 않는다.
 * 그래서 오프라인으로 앱을 켜면 모든 쿼리가 그대로 나가 실패하고, 화면마다 '불러오지 못했어요'가 떴다.
 * 시작할 때 브라우저 값을 한 번 읽고, online/offline 이벤트와 앱으로 돌아올 때(visibilitychange) 다시 맞춘다.
 * 연결이 끊긴 동안 쿼리는 실패하지 않고 멈춰 있다가, 연결되면 이어서 받는다(refetchOnReconnect).
 *
 * trade-off: navigator.onLine 이 false 인데 실제로는 연결된 경우(일부 VPN·가상 어댑터)가 드물게 있다.
 * 그때는 'online' 이벤트가 오거나 앱으로 돌아올 때까지 쿼리가 멈춘다. 끊겼는데 true 인 경우는
 * 요청 시간 제한(FL-01)이 실패로 바꿔 준다.
 */
let installed = false

export function setupNetworkStatus() {
    if (installed || typeof window === 'undefined') return
    installed = true
    onlineManager.setEventListener(setOnline => {
        const sync = () => setOnline(navigator.onLine !== false)
        const onVisible = () => {
            if (document.visibilityState === 'visible') sync()
        }
        sync()
        window.addEventListener('online', sync, false)
        window.addEventListener('offline', sync, false)
        document.addEventListener('visibilitychange', onVisible, false)
        return () => {
            window.removeEventListener('online', sync)
            window.removeEventListener('offline', sync)
            document.removeEventListener('visibilitychange', onVisible)
        }
    })
}

/**
 * 연결된 동안에만 ms 마다 다시 묻는 refetchInterval 값.
 * 끊긴 동안 5초마다 실패 요청을 쌓지 않는다(PW-04).
 */
export const pollWhileOnline = (ms: number) => (): number | false =>
    onlineManager.isOnline() ? ms : false
