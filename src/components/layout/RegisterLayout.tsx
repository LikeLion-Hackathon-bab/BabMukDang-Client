import { useBottomNav, useHeader } from '@/hooks'
import { useAuthStore } from '@/store'
import { useRegisterStore } from '@/store/registerStore'
import { useOnboardingStatus } from '@/query'
import { useMyAgreements } from '@/query/termsQuery'
import { shouldLeaveSignup } from '@/lib/onboardingGuard'
import { isDemoLoginEnabled } from '@/apis/auth'
import { useEffect } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'

// 프로필 다음 단계 화면. 새로고침으로 고른 사진이 빠졌으면 모르고 사진 없이 가입하지 않게 알린다.
const AFTER_PROFILE = ['/prefer-menu', '/allergic-menu']

export function RegisterLayout() {
    const { hideHeader, resetHeader } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const { pathname } = useLocation()
    const photoLost = useRegisterStore(s => s.photoLost && !s.file)
    const dismissPhotoLost = useRegisterStore(s => s.dismissPhotoLost)
    // 가입을 마친 회원이 뒤로 가기로 가입 단계에 오면 Layout 이 홈으로 보낸다. 그동안 가입 화면을 그리지 않는다(A-03).
    const loggedIn = useAuthStore(s => !!s.accessToken)
    const { data: onboarded } = useOnboardingStatus(loggedIn)
    const { data: agreements } = useMyAgreements(loggedIn)
    const leaving = shouldLeaveSignup(onboarded, pathname, {
        loggedIn,
        allRequiredAgreed: agreements?.allRequiredAgreed,
        demoLogin: isDemoLoginEnabled()
    })
    useEffect(() => {
        hideHeader()
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])
    if (leaving) return null
    return (
        <>
            {photoLost && AFTER_PROFILE.includes(pathname) && (
                <div className="-mx-20 bg-white px-20 pt-12">
                    <div className="rounded-12 bg-gray-1 flex flex-col gap-8 px-16 py-12">
                        <p className="text-body2-medium text-gray-7">
                            새로고침해서 고른 사진이 빠졌어요.
                        </p>
                        <div className="flex gap-8">
                            <Link
                                to="/onboarding"
                                className="text-caption-medium bg-gray-7 rounded-full px-12 py-8 text-white">
                                사진 다시 고르기
                            </Link>
                            <button
                                type="button"
                                onClick={dismissPhotoLost}
                                className="text-caption-medium text-gray-7 border-gray-3 rounded-full border px-12 py-8">
                                사진 없이 계속
                            </button>
                        </div>
                    </div>
                </div>
            )}
            <Outlet />
        </>
    )
}
