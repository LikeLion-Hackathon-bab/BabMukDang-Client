// import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './main.css'
import App from './App'
import { ErrorBoundary } from './components/shared/ErrorBoundary'

// 새 배포 뒤 열려 있던 탭이 옛 청크(지연 로딩 페이지)를 요청하다 404가 나면 새 index.html을 받도록
// 한 번만 새로고침한다. 10초 안에 또 실패하면 새로고침하지 않고 ErrorBoundary로 넘긴다(무한 반복 방지).
const PRELOAD_RELOAD_KEY = 'vite-preload-reloaded-at'
window.addEventListener('vite:preloadError', event => {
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
    window.location.reload()
})

createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
        <App />
    </ErrorBoundary>
)
