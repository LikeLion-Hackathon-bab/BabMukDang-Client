import { useNoticeStore } from '@/store/noticeStore'
import { appUpdate, shouldReloadNow } from './appUpdate'

// 새 배포가 열려 있는 앱에 늦게 반영되던 문제(와플 검색, 2026-11-30).
// 서비스워커는 미리 받아 둔 옛 화면을 먼저 보여 주고, 새 서비스워커가 자리를 잡아도
// 이미 떠 있는 화면의 코드는 그대로다. 그래서 새 버전이 자리 잡으면
// 1) "새 버전" 안내에 새로고침 버튼을 띄우고 2) 다음에 아래 탭 화면으로 옮길 때 새로 불러온다(Layout).
// 앱으로 돌아올 때(화면이 다시 보일 때) 새 버전이 있는지 묻는다.
// 쓰는 도중에 주기적으로 묻지는 않는다. 쓰는 도중 바뀌면 옛 청크가 지워져 조율방 같은 화면에서도
// vite:preloadError 새로고침(main.tsx)이 날 수 있어서다.
export const UPDATE_NOTICE_COPY = '새 버전이 나왔어요.'

const reload = () => window.location.reload()

const showUpdateNotice = () => {
    const notice = useNoticeStore.getState()
    // 되돌리기 같은 버튼이 있는 안내는 덮지 않는다. 다음에 화면이 다시 보일 때 띄운다.
    if (notice.message && notice.action) return
    notice.show(UPDATE_NOTICE_COPY, { label: '새로고침', run: reload })
}

const onUpdateReady = () => {
    if (shouldReloadNow(window.location.pathname)) reload()
    else showUpdateNotice()
}

let registered = false

export const register = () => {
    if (!('serviceWorker' in navigator) || registered) return
    registered = true
    // 처음 설치될 때도 controllerchange 가 온다(clientsClaim). 그때는 이미 새 코드라 알리지 않는다.
    // 강력 새로고침처럼 처음에 controller 가 없던 화면도 그 뒤 배포는 알리도록 매번 갱신한다.
    let controlled = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        const wasControlled = controlled
        controlled = true
        if (!wasControlled || appUpdate.ready) return
        appUpdate.ready = true
        onUpdateReady()
    })
    navigator.serviceWorker
        .register('/service-worker.js', { scope: '/' })
        .then(registration => {
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState !== 'visible') return
                if (appUpdate.ready) onUpdateReady()
                else if (navigator.onLine !== false)
                    registration.update().catch(() => {})
            })
        })
        .catch(error => {
            console.error('Service worker registration failed: ', error)
        })
}
