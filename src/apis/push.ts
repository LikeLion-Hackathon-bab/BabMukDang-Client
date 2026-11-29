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

/**
 * 서버가 이미 푸시 토큰을 지웠을 때(모든 기기 로그아웃) 이 브라우저의 기억값만 지운다.
 * 남겨 두면 다음 로그인에서 알림이 켜진 것처럼 보여 다시 켜지 않는다.
 */
export const forgetLocalPushToken = (): void => {
    try {
        localStorage.removeItem(PUSH_TOKEN_KEY)
    } catch {
        // 저장소를 못 쓰면 지울 것도 없다
    }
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
 * 기억해 둔 토큰은 DELETE 가 성공했을 때만 지운다. 실패·시간 초과면 남겨서 다음에 다시 지울 수 있게 한다(r4-m1).
 */
export const unregisterPushTokenBeforeLogout = async (
    timeoutMs = 1500
): Promise<void> => {
    let token: string | null = null
    try {
        token = localStorage.getItem(PUSH_TOKEN_KEY)
    } catch {
        return
    }
    if (!token) return
    const removed = unregisterPushToken(token).then(
        () => {
            try {
                if (localStorage.getItem(PUSH_TOKEN_KEY) === token)
                    localStorage.removeItem(PUSH_TOKEN_KEY)
            } catch {
                // 저장소를 못 쓰면 남겨 둘 수밖에 없다
            }
        },
        () => undefined
    )
    await Promise.race([
        removed,
        new Promise(resolve => setTimeout(resolve, timeoutMs))
    ])
}
