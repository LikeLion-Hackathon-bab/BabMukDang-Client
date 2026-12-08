import { client, refreshTokens } from './client'
import { REQUEST_TIMEOUT_MS } from './timeouts'
import { BaseResponse, TokenResponse } from './dto'

export const logout = async (): Promise<BaseResponse<void>> => {
    // 로그아웃 버튼을 오래 붙잡지 않는다. 늦으면 이 기기에서만 먼저 로그아웃한다(ST-10).
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/auth/logout`,
        null,
        { timeout: REQUEST_TIMEOUT_MS.refresh }
    )
    return res.data
}

// 모든 기기에서 로그아웃(Spring POST /auth/logout-all). 이 기기 refresh 쿠키도 서버가 지운다.
export const logoutAll = async (): Promise<BaseResponse<void>> => {
    const res = await client.post(
        `${import.meta.env.VITE_BASE_API_URL}/auth/logout-all`
    )
    return res.data
}

// 갱신은 client.ts의 단일 promise를 공유한다(SocketContext 등과 동시에 불려도 1회만 전송).
export const refresh = (): Promise<BaseResponse<TokenResponse>> =>
    refreshTokens()

// 시연 로그인(Spring DEMO_LOGIN_ENABLED=true 일 때만 존재). 성공하면 refresh 쿠키가 OAuth 로그인과 같게 심긴다.
export const DEMO_ACCOUNTS = [
    { account: 1, name: '김민준' },
    { account: 2, name: '최서연' },
    { account: 3, name: '박지윤' },
    { account: 4, name: '강태민' },
    { account: 5, name: '이소율' }
] as const

export interface DemoLoginResponse {
    accessToken: string
    signupRequired: boolean
}

export const isDemoLoginEnabled = () =>
    import.meta.env.VITE_DEMO_LOGIN === 'true'

export const demoLogin = async (
    secret: string,
    account: number
): Promise<BaseResponse<DemoLoginResponse>> => {
    const res = await client.post<BaseResponse<DemoLoginResponse>>(
        `${import.meta.env.VITE_BASE_API_URL}/auth/demo-login`,
        { secret, account }
    )
    return res.data
}

/** 시연 로그인 실패 응답을 화면 문구로. */
export function demoLoginErrorMessage(status?: number): string {
    switch (status) {
        case 403:
            return '시연 코드가 맞지 않아요.'
        case 400:
            return '시연 계정을 다시 골라 주세요.'
        case 429:
            return '시도가 너무 많아요. 1분 후 다시 시도해 주세요.'
        case 404:
            return '지금은 시연 로그인을 쓸 수 없어요.'
        default:
            return '로그인하지 못했어요. 잠시 후 다시 시도해 주세요.'
    }
}

/** Spring 소셜 로그인 실패 리다이렉트(/login?error=social_login_failed&reason=...)의 안내 문구. */
export function socialLoginErrorMessage(search: string): string | null {
    const params = new URLSearchParams(search)
    if (params.get('error') !== 'social_login_failed') return null
    return params.get('reason') === 'access_denied'
        ? '카카오 로그인을 취소했어요.'
        : '카카오 로그인에 실패했어요. 다시 시도해 주세요.'
}
