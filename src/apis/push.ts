import { client } from './client'

// 로그아웃 때 Spring 에서 지울 수 있게 이 브라우저가 등록한 토큰을 기억한다(F87).
const PUSH_TOKEN_KEY = 'bmd-push-token'

// 웹 푸시(FCM) 등록 토큰을 Spring 에 저장한다. 토큰 발급(getToken)은 Firebase 실서비스가 필요하다.
export const registerPushToken = async (
    token: string,
    platform = 'web'
): Promise<void> => {
    await client.post(`${import.meta.env.VITE_BASE_API_URL}/push/tokens`, {
        token,
        platform
    })
    try {
        localStorage.setItem(PUSH_TOKEN_KEY, token)
    } catch {
        // 저장소를 못 쓰면 로그아웃 때 지우지 못할 뿐이다
    }
}

export const unregisterPushToken = async (token: string): Promise<void> => {
    await client.delete(`${import.meta.env.VITE_BASE_API_URL}/push/tokens`, {
        data: { token }
    })
}

/** 이 브라우저가 등록해 둔 푸시 토큰이 있는지(알림 설정 버튼 표시용) */
export const hasRegisteredPushToken = (): boolean => {
    try {
        return Boolean(localStorage.getItem(PUSH_TOKEN_KEY))
    } catch {
        return false
    }
}

/**
 * 로그아웃 전에 이 브라우저의 푸시 토큰을 Spring 에서 지운다(DELETE /push/tokens).
 * 최선 노력: 실패하거나 timeoutMs 안에 끝나지 않아도 로그아웃은 그대로 진행한다.
 * 접근 토큰이 필요하므로 세션을 지우기 전에 부른다.
 */
export const unregisterPushTokenBeforeLogout = async (
    timeoutMs = 1500
): Promise<void> => {
    let token: string | null = null
    try {
        token = localStorage.getItem(PUSH_TOKEN_KEY)
        localStorage.removeItem(PUSH_TOKEN_KEY)
    } catch {
        return
    }
    if (!token) return
    await Promise.race([
        unregisterPushToken(token).catch(() => undefined),
        new Promise(resolve => setTimeout(resolve, timeoutMs))
    ])
}
