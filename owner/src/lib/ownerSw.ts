// 서비스워커 등록과 새 버전 안내. 새 서비스워커가 자리 잡으면 화면에 "새로고침" 안내를 띄운다.
type Listener = () => void
const listeners = new Set<Listener>()
let ready = false

export const ownerUpdate = {
    isReady: () => ready,
    subscribe(listener: Listener) {
        listeners.add(listener)
        return () => {
            listeners.delete(listener)
        }
    },
    /** 시험용 */
    markReady() {
        ready = true
        listeners.forEach(l => l())
    }
}

let registered = false

export function registerOwnerSw() {
    if (
        registered ||
        typeof navigator === 'undefined' ||
        !('serviceWorker' in navigator)
    )
        return
    registered = true
    // 처음 설치될 때(controller 없음)는 이미 새 코드라 알리지 않는다
    let controlled = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        const was = controlled
        controlled = true
        if (!was || ready) return
        ownerUpdate.markReady()
    })
    const start = () =>
        navigator.serviceWorker
            .register('/service-worker.js', { scope: '/' })
            .then(registration => {
                // 앱으로 돌아올 때 새 버전이 있는지 묻는다
                document.addEventListener('visibilitychange', () => {
                    if (
                        document.visibilityState === 'visible' &&
                        navigator.onLine !== false
                    )
                        registration.update().catch(() => {})
                })
            })
            .catch(() => {})
    if (document.readyState === 'complete') start()
    else window.addEventListener('load', start, { once: true })
}
