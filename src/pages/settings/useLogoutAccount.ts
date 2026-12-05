import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { logout as logoutAccount } from '@/apis/auth'
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { clearPendingReferralCode } from '@/apis/referral'
import { useAuthStore } from '@/store'
import { clearResumePath } from '@/lib/resumeAfterLogin'
import { useNoticeStore } from '@/store/noticeStore'

/** 이 기기에서 로그아웃한다. 프로필 화면과 설정 화면이 같이 쓴다. */
export function useLogoutAccount() {
    const clearSession = useAuthStore(state => state.logout)
    const cache = useQueryClient()
    const navigate = useNavigate()
    return useMutation({
        // 푸시 토큰 해제는 최선 노력(최대 1.5초)이고 실패해도 로그아웃은 진행한다(F87)
        mutationFn: async () => {
            await unregisterPushTokenBeforeLogout()
            return logoutAccount()
        },
        onSuccess: () => {
            clearResumePath()
            // 받아 둔 초대 코드가 이 기기에서 다음에 가입하는 사람에게 등록되지 않게 지운다
            clearPendingReferralCode()
            clearSession()
            cache.clear()
            navigate('/login', { replace: true })
        },
        // 브라우저 기본 알림창 대신 앱 안내(DS-21)
        onError: () =>
            useNoticeStore
                .getState()
                .show('로그아웃하지 못했어요. 다시 시도해 주세요.')
    })
}
