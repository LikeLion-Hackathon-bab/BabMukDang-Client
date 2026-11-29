import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { logoutAll } from '@/apis/auth'
import { forgetLocalPushToken } from '@/apis/push'
import { clearPendingReferralCode } from '@/apis/referral'
import { apiErrorOf } from '@/lib/serverCopy'
import { useAuthStore } from '@/store'

export const LOGOUT_ALL_DONE_NOTICE = '모든 기기에서 로그아웃했어요.'

/** 시연 계정은 여러 사람이 같이 써서 서버가 막는다(REQUEST_016). 이 기기 로그아웃만 된다. */
export const isDemoLogoutAllRefused = (error: unknown) =>
    apiErrorOf(error).code === 'REQUEST_016'

/** 실패 응답을 화면 문구로. */
export function logoutAllErrorMessage(error: unknown): string {
    if (isDemoLogoutAllRefused(error))
        return '시연 계정은 이 기기에서만 로그아웃할 수 있어요.'
    return '로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

/**
 * 모든 기기에서 로그아웃한다. 서버가 모든 기기의 로그인과 푸시 토큰을 지우므로
 * 이 기기 푸시 토큰은 서버에 해제 요청을 보내지 않고 기억값만 지운다. 받아 둔 초대 코드도 지워
 * 같은 기기에서 다음에 가입하는 사람에게 넘어가지 않게 한다. 끝나면 로그인 화면에 안내를 띄운다.
 */
export function useLogoutAllDevices() {
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    return useMutation({
        mutationFn: () => logoutAll(),
        onSuccess: () => {
            forgetLocalPushToken()
            clearPendingReferralCode()
            clearSession()
            cache.clear()
            navigate('/login', {
                replace: true,
                state: { notice: LOGOUT_ALL_DONE_NOTICE }
            })
        }
    })
}
