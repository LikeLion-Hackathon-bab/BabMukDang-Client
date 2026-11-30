import { useNoticeStore } from '@/store/noticeStore'
import {
    appUpdate,
    shouldReloadNow,
    UPDATE_CHECK_INTERVAL_MS
} from './appUpdate'

// 새 배포가 열려 있는 앱에 늦게 반영되던 문제(와플 검색, 2026-11-30).
// 서비스워커는 미리 받아 둔 옛 화면을 먼저 보여 주고, 새 서비스워커가 자리를 잡아도
// 이미 떠 있는 화면의 코드는 그대로다. 그래서 새 버전이 자리 잡으면
// 1) "새 버전" 안내에 새로고침 버튼을 띄우고 2) 다음에 아래 탭 화면으로 옮길 때 새로 불러온다.
// 앱으로 돌아올 때(화면이 다시 보일 때)와 한 시간마다 새 버전이 있는지 묻는다.
export const UPDATE_NOTICE_COPY = '새 버전이 나왔어요.'

const reload = () => window.location.reload()

const showUpdateNotice = () =>
    useNoticeStore
        .getState()
        .show(UPDATE_NOTICE_COPY, { label: '새로고침', run: reload })

export const register = () => {
    if (!('serviceWorker' in navigator)) return
    // 처음 설치될 때도 controllerchange 가 온다(clientsClaim). 그때는 이미 새 코드라 알리지 않는다.
    const hadController = Boolean(navigator.serviceWorker.controller)
    navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || appUpdate.ready) return
        appUpdate.ready = true
        if (shouldReloadNow(window.location.pathname)) reload()
        else showUpdateNotice()
    })
    navigator.serviceWorker
        .register('/service-worker.js', { scope: '/' })
        .then(registration => {
            const check = () => {
                if (navigator.onLine === false) return
                registration.update().catch(() => {})
            }
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState !== 'visible') return
                if (appUpdate.ready) showUpdateNotice()
                else check()
            })
            window.setInterval(check, UPDATE_CHECK_INTERVAL_MS)
        })
        .catch(error => {
            console.error('Service worker registration failed: ', error)
        })
}
