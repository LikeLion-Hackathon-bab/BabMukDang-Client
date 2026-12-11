/* global importScripts, firebase */
// Firebase Cloud Messaging 서비스 워커(scope /firebase-cloud-messaging-push-scope, src/firebase.ts가 등록).
// 이 파일은 템플릿이다. 빌드·개발 서버에서 vite.config.ts의 firebaseMessagingSw 플러그인이
// __FIREBASE_CONFIG__ 를 VITE_FIREBASE_* 값(JSON)으로, __FIREBASE_VERSION__ 을 설치된 firebase 버전으로 바꿔
// /firebase-messaging-sw.js 로 내보낸다. 설정이 없으면 null이 들어가고 Firebase를 초기화하지 않는다.
const firebaseConfig = __FIREBASE_CONFIG__
const firebaseVersion = __FIREBASE_VERSION__

// 알림 클릭 판단 함수(src/lib/pushOpen.ts). vite.config.ts 가 아래 줄을 그 파일 내용(타입 제거)으로 바꾼다.
// __PUSH_OPEN_CORE__

// 알림 클릭: Firebase SDK의 클릭 처리보다 먼저 등록해 data.url(같은 출처 경로)로 연다(C-GP4).
// 앱 창이 열려 있으면 그 창을 앞으로 가져오고 postMessage 로 경로를 넘긴다. 앱이 알림함 카드와 같은
// 순서(대기실이면 입장 API 먼저)로 연다. 이 서비스 워커는 scope 가 달라 앱 창을 제어하지 않아
// WindowClient.navigate() 를 쓸 수 없다. 창이 없으면 새 창을 연다(대기실은 /noti?pushOpen= 을 거친다).
self.addEventListener('notificationclick', event => {
    const data = event.notification.data || {}
    if (event.action) return
    event.notification.close()
    if (data.FCM_MSG) event.stopImmediatePropagation()

    const origin = self.location.origin
    const path = pushTargetPath(data, origin)

    event.waitUntil(
        self.clients
            .matchAll({ type: 'window', includeUncontrolled: true })
            .then(clientList => {
                const plan = planPushClick(clientList, path, origin)
                if (plan.kind === 'focus') {
                    plan.client.postMessage(plan.message)
                    return plan.client.focus().catch(() => undefined)
                }
                if (self.clients.openWindow) {
                    return self.clients.openWindow(plan.url)
                }
            })
    )
})

if (firebaseConfig) {
    importScripts(
        `https://www.gstatic.com/firebasejs/${firebaseVersion}/firebase-app-compat.js`,
        `https://www.gstatic.com/firebasejs/${firebaseVersion}/firebase-messaging-compat.js`
    )
    firebase.initializeApp(firebaseConfig)
    // notification 필드가 있는 메시지는 SDK가 백그라운드에서 알림을 띄운다.
    firebase.messaging()
}
