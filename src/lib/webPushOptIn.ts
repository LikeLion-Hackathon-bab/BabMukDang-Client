import { firebasePushSettingsFromEnv } from './firebaseEnv'

// VITE_FIREBASE_* 가 비어 있으면 false: Firebase SDK 청크도 받지 않는다.
const pushConfigured = firebasePushSettingsFromEnv(import.meta.env) !== null

/**
 * 눌렀을 때 실제로 웹 푸시 권한을 물을 수 있는지. 이미 허용·거부했거나 푸시를 못 쓰면 false.
 * false 면 '푸시 알림 켜기' 버튼을 보이지 않는다(눌러도 아무 일이 없다, B-09).
 */
export const canAskWebPush = (): boolean =>
    pushConfigured &&
    'Notification' in window &&
    Notification.permission === 'default'

/**
 * 사용자가 "알림 받기"를 눌렀을 때 웹 푸시를 켠다. 설정·지원·권한이 없으면 조용히 끝난다.
 * 권한 요청은 첫 await 전에 불러 사용자 동작(클릭) 안에서 일어나게 한다(Safari 요구사항).
 */
export const enableWebPushFromUserGesture = async (): Promise<void> => {
    if (!pushConfigured || !('Notification' in window)) return
    try {
        const permission =
            Notification.permission === 'default'
                ? await Notification.requestPermission()
                : Notification.permission
        if (permission !== 'granted') return
        const { subscribeToPush } = await import('@/firebase')
        await subscribeToPush()
    } catch {
        // 푸시는 선택 기능이다. 실패해도 앱 알림함으로 알림을 받는다.
    }
}
