import { onlineManager } from '@tanstack/react-query'

/*
 * 연결 상태(PW-04).
 *
 * 브라우저의 연결 상태(navigator.onLine + online/offline 이벤트)를 이 모듈이 따로 들고,
 * 안내 띠와 폴링 멈춤에 쓴다. TanStack Query 에는 '끊김'을 알리지 않는다.
 *
 * 왜 TanStack 에 끊김을 알리지 않나(trade-off):
 * - 알리면 끊긴 동안 쿼리가 실패 대신 '멈춤(paused)' 상태가 된다. 이때 isLoading 은 false 이고 data 는 없다.
 *   이 앱의 화면 60여 곳이 isLoading 으로 로딩을 가르므로, 오프라인으로 켜면 "도착한 알림이 없어요" 같은
 *   틀린 빈 화면이 뜬다(하네스에서 확인). 화면마다 fetchStatus 'paused' 를 다루게 고치는 비용이 크다.
 * - 알리지 않으면 요청은 곧바로(인터넷 끊김 오류) 실패하고 각 화면의 '불러오지 못했어요 · 다시 불러오기'가 뜬다.
 *   여기에 안내 띠가 원인과 할 일을 덧붙인다. 사실과 다른 화면이 나오지 않는다.
 * - 대신 다시 연결되는 순간에는 TanStack 에 '다시 연결됨'을 알려 refetchOnReconnect 로 실패한 화면을 자동으로 다시 받는다.
 *
 * navigator.onLine 이 true 인데 실제로는 끊긴 경우(망이 멈춘 경우)는 요청 시간 제한(FL-01)이 실패로 바꾼다.
 */
type Listener = () => void

let online =
    typeof navigator === 'undefined' ? true : navigator.onLine !== false
const listeners = new Set<Listener>()

function setBrowserOnline(next: boolean) {
    if (online === next) return
    online = next
    listeners.forEach(l => l())
}

/** 브라우저가 연결돼 있다고 보는지 */
export const isBrowserOnline = () => online

/** 연결 상태가 바뀌면 부른다. 해제 함수를 돌려준다. */
export function subscribeBrowserOnline(listener: Listener) {
    listeners.add(listener)
    return () => {
        listeners.delete(listener)
    }
}

let installed = false

export function setupNetworkStatus() {
    if (installed || typeof window === 'undefined') return
    installed = true
    const sync = () => setBrowserOnline(navigator.onLine !== false)
    // 앱으로 돌아올 때 놓친 이벤트를 맞춘다(iOS 홈 화면 앱은 숨은 동안 이벤트를 받지 못할 수 있다)
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') sync()
    })
    window.addEventListener('offline', sync)
    window.addEventListener('online', sync)
    onlineManager.setEventListener(setOnline => {
        setOnline(true)
        const onOnline = () => {
            // 끊김은 알리지 않았으므로, 바뀜을 만들어 '다시 연결됨' 처리(refetchOnReconnect)를 일으킨다
            setOnline(false)
            setOnline(true)
        }
        window.addEventListener('online', onOnline)
        return () => window.removeEventListener('online', onOnline)
    })
    sync()
}

/**
 * 연결된 동안에만 ms 마다 다시 묻는 refetchInterval 값.
 * 끊긴 동안 5초마다 실패 요청을 쌓지 않는다(PW-04).
 */
export const pollWhileOnline = (ms: number) => (): number | false =>
    isBrowserOnline() ? ms : false

/** 시험용: 연결 상태를 직접 바꾼다 */
export const __setBrowserOnlineForTest = setBrowserOnline

// 조율방 연결 띠가 화면에 있는지(C-FE14). 조율방은 띠가 연결 상태와 할 일을 보여 주므로
// 아래쪽 오프라인 안내(OfflineNotice)를 겹쳐 띄우지 않는다. 경로가 아니라 띠가 실제로 있는지를 본다.
let roomBands = 0
const roomBandListeners = new Set<Listener>()

/** 조율방 연결 띠가 그려져 있는지 */
export const hasRoomConnectionBand = () => roomBands > 0

/** 띠가 생기거나 없어지면 부른다 */
export function subscribeRoomConnectionBand(listener: Listener) {
    roomBandListeners.add(listener)
    return () => {
        roomBandListeners.delete(listener)
    }
}

/** 조율방 연결 띠가 그려질 때 부른다. 돌려준 함수로 없앤다 */
export function registerRoomConnectionBand() {
    roomBands += 1
    roomBandListeners.forEach(l => l())
    return () => {
        roomBands -= 1
        roomBandListeners.forEach(l => l())
    }
}
