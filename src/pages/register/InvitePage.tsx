import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { savePendingReferralCode } from '@/apis/referral'
import { useAuthStore } from '@/store'

// Spring이 만든 초대 링크(app.referral.base-url?code=…)의 도착 화면.
// 코드를 보관하고 로그인(가입) 화면으로 보낸다. 가입을 마치면 자동으로 등록한다.
export function InvitePage() {
    const navigate = useNavigate()
    const [params] = useSearchParams()
    useEffect(() => {
        const code = params.get('code')?.trim()
        if (code) savePendingReferralCode(code.toUpperCase())
        const loggedIn = Boolean(useAuthStore.getState().accessToken)
        navigate(loggedIn ? '/profile' : '/login', { replace: true })
    }, [])
    return null
}
