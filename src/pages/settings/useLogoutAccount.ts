import { useMutation, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import { useNavigate } from 'react-router-dom'

import { logout as logoutAccount } from '@/apis/auth'
import { markPendingServerLogout } from '@/apis/client'
import { isTimeoutError } from '@/apis/timeouts'
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { clearPendingReferralCode } from '@/apis/referral'
import { useAuthStore } from '@/store'
import { clearResumePath } from '@/lib/resumeAfterLogin'

/** 망 오류(응답 없음)일 때 다시 보내는 횟수와 간격. 로그아웃은 같은 요청을 여러 번 보내도 결과가 같다. */
const RETRY_DELAYS_MS = [600, 1500]

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function isNetworkError(e: unknown) {
    // 시간 초과는 다시 보내도 또 오래 기다리게 되므로 다시 보내지 않는다
    return (
        isAxiosError(e) &&
        !e.response &&
        e.code !== 'ERR_CANCELED' &&
        !isTimeoutError(e)
    )
}

/** 서버 로그아웃을 보낸다. 망 오류면 두 번 더 해 본다. 서버가 받았으면 true. */
export async function logoutOnServer(
    send: () => Promise<unknown> = logoutAccount
): Promise<boolean> {
    for (let attempt = 0; ; attempt++) {
        try {
            await send()
            return true
        } catch (e) {
            const offline =
                typeof navigator !== 'undefined' && navigator.onLine === false
            if (
                !isNetworkError(e) ||
                offline ||
                attempt >= RETRY_DELAYS_MS.length
            )
                return false
            await sleep(RETRY_DELAYS_MS[attempt])
        }
    }
}

export const LOCAL_ONLY_LOGOUT_NOTICE =
    '이 기기에서 로그아웃했어요. 인터넷에 다시 연결되면 서버에도 알릴게요.'

/**
 * 이 기기에서 로그아웃한다. 프로필 화면과 설정 화면이 같이 쓴다.
 * 서버 응답과 상관없이 이 기기의 로그인 정보는 지운다(ST-10). 망 오류로 서버에 못 알렸으면
 * 표시를 남겨 다음에 앱을 열 때 refresh 쿠키로 다시 로그인되지 않게 하고, 연결되면 다시 보낸다.
 */
export function useLogoutAccount() {
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    return useMutation({
        // 푸시 토큰 해제는 최선 노력(최대 1.5초)이고 실패해도 로그아웃은 진행한다(F87)
        mutationFn: async () => {
            await unregisterPushTokenBeforeLogout()
            return logoutOnServer()
        },
        onSuccess: serverDone => {
            clearResumePath()
            // 받아 둔 초대 코드가 이 기기에서 다음에 가입하는 사람에게 등록되지 않게 지운다
            clearPendingReferralCode()
            clearSession()
            if (!serverDone) markPendingServerLogout()
            cache.clear()
            navigate('/login', {
                replace: true,
                state: serverDone
                    ? undefined
                    : { notice: LOCAL_ONLY_LOGOUT_NOTICE }
            })
        }
    })
}
