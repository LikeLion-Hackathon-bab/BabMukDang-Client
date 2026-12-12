// 정지 회원 이의 제기 API(C-UX14). 로그인 토큰이 아니라 X-Appeal-Token 으로 부른다.
// client(로그인 인터셉터: 401 이면 갱신·로그아웃)를 거치지 않게 axios 를 바로 쓴다.
import axios, { isAxiosError } from 'axios'

import { refreshTokens } from './client'
import type { BaseResponse } from './dto'
import { REQUEST_TIMEOUT_MS } from './timeouts'
import {
    appealTokenFrom,
    clearAppealToken,
    rememberAppealToken,
    storedAppealToken
} from '@/lib/appealToken'

const BASE = import.meta.env.VITE_BASE_API_URL
const HEADER = 'X-Appeal-Token'

export type AppealStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED'

export interface SuspensionAppealView {
    suspended: boolean
    suspendedAt: string | null
    canAppeal: boolean
    appeal: {
        status: AppealStatus
        reason: string
        createdAt: string
        decisionNote: string | null
        decidedAt: string | null
    } | null
    contactEmail: string | null
}

export type AppealTokenResult =
    | { kind: 'token'; token: string }
    // 갱신이 성공했다: 정지가 풀린 계정이다
    | { kind: 'active' }
    // 쿠키가 없거나 지워졌다: 카카오로 다시 로그인해야 토큰을 받는다
    | { kind: 'login' }

/**
 * 이의 제기 토큰을 얻는다. 저장된 것이 있으면 쓰고, 없으면 refresh 쿠키로 갱신을 보내
 * 403 MEMBER_SUSPENDED 응답에 담긴 토큰을 받는다(서버는 이때 기기 세션을 지우므로 한 번만 받을 수 있다).
 */
export async function obtainAppealToken(): Promise<AppealTokenResult> {
    const saved = storedAppealToken()
    if (saved) return { kind: 'token', token: saved }
    try {
        // 화면 틀(Layout)도 같은 때 세션 복원 갱신을 보낸다. 같은 갱신 하나를 나눠 쓰고,
        // 403 응답의 토큰은 refreshTokens 가 저장한다(서버는 첫 갱신 뒤 기기 세션을 지워 두 번째는 401)
        await refreshTokens()
        return { kind: 'active' }
    } catch (e) {
        const token = storedAppealToken()
        if (token) return { kind: 'token', token }
        // 이 탭에서 세션이 이미 끝났다(API 403 으로 정지를 알았다). 갱신은 아직 안 보냈으니 직접 한 번 보낸다
        if (isAxiosError(e) && e.code === 'ERR_SESSION_ENDED')
            return refreshForAppeal()
        if (isAxiosError(e) && (!e.response || e.response.status >= 500))
            throw e
        return { kind: 'login' }
    }
}

async function refreshForAppeal(): Promise<AppealTokenResult> {
    try {
        await axios.post(`${BASE}/auth/refresh`, null, {
            withCredentials: true,
            timeout: REQUEST_TIMEOUT_MS.refresh
        })
        return { kind: 'active' }
    } catch (e) {
        if (isAxiosError(e) && e.response?.status === 403) {
            const token = appealTokenFrom(e.response.data)
            if (token) {
                rememberAppealToken(token)
                return { kind: 'token', token }
            }
        }
        if (isAxiosError(e) && e.response && e.response.status < 500)
            return { kind: 'login' }
        throw e
    }
}

export async function getAppealView(
    token: string
): Promise<BaseResponse<SuspensionAppealView>> {
    try {
        const res = await axios.get(`${BASE}/suspension-appeal`, {
            headers: { [HEADER]: token },
            timeout: REQUEST_TIMEOUT_MS.read
        })
        return res.data
    } catch (e) {
        forgetIfRejected(e)
        throw e
    }
}

export async function sendAppeal(
    token: string,
    reason: string
): Promise<BaseResponse<SuspensionAppealView>> {
    try {
        const res = await axios.post(
            `${BASE}/suspension-appeal`,
            { reason },
            { headers: { [HEADER]: token }, timeout: REQUEST_TIMEOUT_MS.write }
        )
        return res.data
    } catch (e) {
        forgetIfRejected(e)
        throw e
    }
}

/** 토큰이 만료·무효(401)면 지운다. 다음에는 다시 로그인해서 받는다 */
function forgetIfRejected(e: unknown) {
    if (isAxiosError(e) && e.response?.status === 401) clearAppealToken()
}
