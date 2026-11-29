import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { logoutAll } from '@/apis/auth'
import { apiErrorOf } from '@/lib/serverCopy'
import { useAuthStore } from '@/store'

export const LOGOUT_ALL_DONE_NOTICE = '모든 기기에서 로그아웃했어요.'

/** 실패 응답을 화면 문구로. 시연 계정(REQUEST_016)은 이 기기 로그아웃만 된다. */
export function logoutAllErrorMessage(error: unknown): string {
    const { code } = apiErrorOf(error)
    if (code === 'REQUEST_016')
        return '시연 계정은 이 기기에서만 로그아웃할 수 있어요.'
    return '로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

/**
 * 모든 기기에서 로그아웃한다. 서버가 모든 기기의 로그인과 푸시 토큰을 지우므로
 * 이 기기 푸시 토큰을 따로 해제하지 않는다. 끝나면 로그인 화면에 안내를 띄운다.
 */
export function useLogoutAllDevices() {
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    return useMutation({
        mutationFn: () => logoutAll(),
        onSuccess: () => {
            clearSession()
            cache.clear()
            navigate('/login', {
                replace: true,
                state: { notice: LOGOUT_ALL_DONE_NOTICE }
            })
        }
    })
}
