import { client } from './client'

// 웹 푸시(FCM) 등록 토큰을 Spring 에 저장한다. 토큰 발급(getToken)은 Firebase 실서비스가 필요하다.
export const registerPushToken = async (
    token: string,
    platform = 'web'
): Promise<void> => {
    await client.post(`${import.meta.env.VITE_BASE_API_URL}/push/tokens`, {
        token,
        platform
    })
}

export const unregisterPushToken = async (token: string): Promise<void> => {
    await client.delete(`${import.meta.env.VITE_BASE_API_URL}/push/tokens`, {
        data: { token }
    })
}
