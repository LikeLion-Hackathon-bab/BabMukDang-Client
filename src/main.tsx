// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './main.css'
import App from './App'
import { ErrorBoundary } from './components/shared/ErrorBoundary'
import { skipLeaveWarning } from './lib/leaveWarning'
import { isPreloadingPages } from './lib/lazyPage'
import { appUpdate } from './lib/appUpdate'
import { OfflineNotice } from './components/shared/OfflineNotice'
import { setupNetworkStatus } from './lib/networkStatus'
import { appCssReady } from './lib/appCss'

// 첫 쿼리가 나가기 전에 연결 상태를 맞춘다(PW-04)
setupNetworkStatus()

// 새 배포 뒤 열려 있던 탭이 옛 청크(지연 로딩 페이지)를 요청하다 404가 나면 새 index.html을 받도록
// 한 번만 새로고침한다. 10초 안에 또 실패하면 새로고침하지 않고 ErrorBoundary로 넘긴다(무한 반복 방지).
const PRELOAD_RELOAD_KEY = 'vite-preload-reloaded-at'
window.addEventListener('vite:preloadError', event => {
    // 탭 화면을 미리 받다 난 실패(PF-04)는 새로고침하지 않는다. 사용자가 누른 것이 아니라서
    // 글쓰기 중이던 내용이 사라질 수 있다. 새 버전 표시만 켜서 다음 탭 이동 때 새로고침하게 한다.
    if (isPreloadingPages()) {
        appUpdate.ready = true
        return
    }
    let last = 0
    try {
        last = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY)) || 0
    } catch {
        return
    }
    if (Date.now() - last < 10_000) return
    try {
        sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(Date.now()))
    } catch {
        return
    }
    event.preventDefault()
    skipLeaveWarning()
    window.location.reload()
})

// iOS 사파리는 문서에 touchstart 처리기가 하나도 없으면 :active 를 그리지 않는다.
// 버튼 누름 반응(main.css)이 아이폰에서도 보이도록 빈 처리기를 둔다(스크롤을 막지 않게 passive).
document.addEventListener('touchstart', () => {}, { passive: true })

// 빌드에서는 앱 CSS 를 그림을 막지 않게 받는다(C-SP2). 시트가 붙기 전에 그리면 꾸밈 없는 화면이 보이므로
// 붙은 뒤에 그린다. 그동안은 index.html 의 로고가 보인다.
void appCssReady().then(() => {
    createRoot(document.getElementById('root')!).render(
        <ErrorBoundary>
            <App />
            <OfflineNotice />
        </ErrorBoundary>
    )
})
