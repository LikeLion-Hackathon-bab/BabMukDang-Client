import { initializeApp, getApps, FirebaseApp } from 'firebase/app'
import {
    getMessaging,
    getToken,
    isSupported,
    onMessage,
    Messaging,
    MessagePayload
} from 'firebase/messaging'
import { registerPushToken } from '@/apis/push'
import {
    firebasePushSettingsFromEnv,
    type FirebaseWebConfig
} from '@/lib/firebaseEnv'

// Firebase 웹 설정은 VITE_FIREBASE_* 환경변수에서 읽는다(.env.example). 값이 없으면 null이고 웹 푸시를 켜지 않는다.
const pushSettings = firebasePushSettingsFromEnv(import.meta.env)

export const firebaseConfig: FirebaseWebConfig | null =
    pushSettings?.config ?? null

/** 서비스 워커 주소. 빌드 때 vite.config.ts가 같은 VITE_FIREBASE_* 값을 넣어 만든다. */
export const FIREBASE_SW_URL = '/firebase-messaging-sw.js'
// 앱 서비스 워커(service-worker.js, scope "/")를 덮어쓰지 않게 Firebase SDK 기본 scope를 따로 쓴다.
const FIREBASE_SW_SCOPE = '/firebase-cloud-messaging-push-scope'

let app: FirebaseApp | null = null
let messaging: Messaging | null = null

export const isPushConfigured = (): boolean => pushSettings !== null

// Firebase 앱 초기화. 설정이 없으면 아무것도 하지 않는다.
export const initializeFirebase = (
    config: FirebaseWebConfig | null = firebaseConfig
): FirebaseApp | null => {
    if (app) return app
    if (!config) return null
    try {
        const created = getApps()[0] ?? initializeApp(config)
        messaging = getMessaging(created)
        app = created
        return app
    } catch (error) {
        // 서비스 워커·IndexedDB 가 없는 브라우저 등: 푸시 없이 계속한다
        if (import.meta.env.DEV) console.warn('Firebase 초기화 실패:', error)
        return null
    }
}

// FCM 메시징 인스턴스 가져오기
export const getMessagingInstance = (): Messaging | null => messaging

// FCM 토큰 가져오기. 설정·지원이 없거나 실패하면 null.
export const getFCMToken = async (
    serviceWorkerRegistration?: ServiceWorkerRegistration
): Promise<string | null> => {
    if (!pushSettings || !messaging) return null
    try {
        const token = await getToken(messaging, {
            vapidKey: pushSettings.vapidKey,
            serviceWorkerRegistration
        })
        return token || null
    } catch (error) {
        if (import.meta.env.DEV) console.warn('FCM 토큰 발급 실패:', error)
        return null
    }
}

/**
 * 웹 푸시 구독: 알림 권한 → Firebase 서비스 워커 등록 → FCM 토큰 → Spring 저장.
 * 설정(VITE_FIREBASE_*)이 없거나, 브라우저가 지원하지 않거나, 권한이 없으면 조용히 null을 돌려준다.
 * requestPermission이 true면 권한을 묻는다(사용자 동작에서만 부른다).
 */
export const subscribeToPush = async ({
    requestPermission = false
}: { requestPermission?: boolean } = {}): Promise<string | null> => {
    if (!pushSettings) return null
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
        return null
    }
    try {
        if (!(await isSupported())) return null
        let permission = Notification.permission
        if (permission === 'default' && requestPermission) {
            permission = await Notification.requestPermission()
        }
        if (permission !== 'granted') return null

        initializeFirebase()
        const registration = await navigator.serviceWorker.register(
            FIREBASE_SW_URL,
            { scope: FIREBASE_SW_SCOPE }
        )
        const token = await getFCMToken(registration)
        if (!token) return null
        await registerPushToken(token, 'web')
        return token
    } catch (error) {
        if (import.meta.env.DEV) console.warn('웹 푸시 구독 실패:', error)
        return null
    }
}

// 포그라운드 메시지 처리. 초기화 전이면 아무것도 하지 않는 해제 함수를 돌려준다.
export const onForegroundMessage = (
    callback: (payload: MessagePayload) => void
) => {
    if (!messaging) return () => {}
    return onMessage(messaging, callback)
}
