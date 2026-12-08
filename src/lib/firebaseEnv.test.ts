import { describe, expect, it } from 'vitest'
import { firebasePushSettingsFromEnv } from './firebaseEnv'

const full = {
    VITE_FIREBASE_API_KEY: 'k',
    VITE_FIREBASE_AUTH_DOMAIN: 'p.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'p',
    VITE_FIREBASE_STORAGE_BUCKET: '',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '1',
    VITE_FIREBASE_APP_ID: '1:1:web:a',
    VITE_FIREBASE_VAPID_KEY: 'v'
}

describe('firebasePushSettingsFromEnv', () => {
    it('필수 값이 모두 있으면 설정과 VAPID 키를 돌려준다(빈 선택 값은 뺀다)', () => {
        expect(firebasePushSettingsFromEnv(full)).toEqual({
            config: {
                apiKey: 'k',
                authDomain: 'p.firebaseapp.com',
                projectId: 'p',
                messagingSenderId: '1',
                appId: '1:1:web:a'
            },
            vapidKey: 'v'
        })
    })

    it('값이 없거나 하나라도 비면 null: 푸시를 켜지 않는다', () => {
        expect(firebasePushSettingsFromEnv({})).toBeNull()
        expect(
            firebasePushSettingsFromEnv({
                ...full,
                VITE_FIREBASE_VAPID_KEY: ' '
            })
        ).toBeNull()
        expect(
            firebasePushSettingsFromEnv({
                ...full,
                VITE_FIREBASE_APP_ID: undefined
            })
        ).toBeNull()
    })
})
