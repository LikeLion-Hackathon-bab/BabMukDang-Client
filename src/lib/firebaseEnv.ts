// Firebase 웹 설정을 VITE_FIREBASE_* 환경변수에서 읽는다.
// 앱(src/firebase.ts)과 vite.config.ts(서비스 워커 주입)가 같이 쓴다. DOM·Vite 타입에 기대지 않는다.

export interface FirebaseWebConfig {
    apiKey: string
    authDomain?: string
    projectId: string
    storageBucket?: string
    messagingSenderId: string
    appId: string
}

export interface FirebasePushSettings {
    config: FirebaseWebConfig
    vapidKey: string
}

type Env = Record<string, unknown>

const read = (env: Env, key: string): string => {
    const v = env[key]
    return typeof v === 'string' ? v.trim() : ''
}

/** 웹 푸시에 필요한 값(설정 4개 + VAPID 키)이 모두 있을 때만 돌려준다. 하나라도 비면 null: 푸시를 켜지 않는다. */
export const firebasePushSettingsFromEnv = (
    env: Env
): FirebasePushSettings | null => {
    const config: FirebaseWebConfig = {
        apiKey: read(env, 'VITE_FIREBASE_API_KEY'),
        projectId: read(env, 'VITE_FIREBASE_PROJECT_ID'),
        messagingSenderId: read(env, 'VITE_FIREBASE_MESSAGING_SENDER_ID'),
        appId: read(env, 'VITE_FIREBASE_APP_ID')
    }
    const vapidKey = read(env, 'VITE_FIREBASE_VAPID_KEY')
    if (
        !config.apiKey ||
        !config.projectId ||
        !config.messagingSenderId ||
        !config.appId ||
        !vapidKey
    ) {
        return null
    }
    const authDomain = read(env, 'VITE_FIREBASE_AUTH_DOMAIN')
    const storageBucket = read(env, 'VITE_FIREBASE_STORAGE_BUCKET')
    if (authDomain) config.authDomain = authDomain
    if (storageBucket) config.storageBucket = storageBucket
    return { config, vapidKey }
}
