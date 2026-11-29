import { useBottomNav, useHeader } from '@/hooks'
import { useRegisterStore } from '@/store/registerStore'
import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'

// 프로필 다음 단계 화면. 새로고침으로 고른 사진이 빠졌으면 여기서 가입을 마치지 않고 첫 화면으로 돌려보낸다.
const AFTER_PROFILE = ['/prefer-menu', '/allergic-menu']

export function RegisterLayout() {
    const { hideHeader, resetHeader } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { pathname } = useLocation()
    const photoLost = useRegisterStore(s => s.photoLost && !s.file)
    useEffect(() => {
        hideHeader()
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])
    // 사진은 초안에 남기지 않는다. 모르고 사진 없이 가입하지 않게, 첫 화면에서 다시 고르거나 그대로 다음을 누르게 한다
    if (photoLost && AFTER_PROFILE.includes(pathname))
        return (
            <Navigate
                to="/onboarding"
                replace
            />
        )
    return <Outlet />
}
