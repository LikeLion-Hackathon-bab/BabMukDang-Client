import { useBottomNav, useHeader } from '@/hooks'
import { useAuthStore } from '@/store'
import { useRegisterStore } from '@/store/registerStore'
import { useOnboardingStatus } from '@/query'
import { useMyAgreements } from '@/query/termsQuery'
import { shouldLeaveSignup } from '@/lib/onboardingGuard'
import { isDemoLoginEnabled } from '@/apis/auth'
import { useEffect } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { BackIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'

// 프로필 다음 단계 화면. 새로고침으로 고른 사진이 빠졌으면 모르고 사진 없이 가입하지 않게 알린다.
const AFTER_PROFILE = ['/prefer-menu', '/allergic-menu']
// 가입 입력 세 단계(DS-18). 몇 번째인지와 앞 단계로 가는 길을 위에 보인다.
// 홈 화면에 추가한 앱(standalone)에는 브라우저 뒤로 버튼이 없어 화면 안에 둔다.
const STEPS = ['/onboarding', '/prefer-menu', '/allergic-menu']

function RegisterSteps({ pathname }: { pathname: string }) {
    const navigate = useNavigate()
    const location = useLocation()
    const index = STEPS.indexOf(pathname)
    if (index < 0) return null
    const current = index + 1
    const goBack = () => {
        // 앞 단계에서 넘어왔으면 기록을 한 칸 되돌리고, 주소로 바로 들어왔으면 앞 단계로 바꾼다.
        // 입력값은 가입 store 에 남아 있어 돌아가도 그대로다.
        // (주소로 바로 들어와 약관 화면을 거쳐 돌아온 경우는 기록이 바뀌어 있어 -1 이 앱 밖으로 나갈 수 있다)
        const fromStep = (location.state as { fromStep?: boolean } | null)
            ?.fromStep
        if (fromStep) navigate(-1)
        else navigate(STEPS[index - 1], { replace: true })
    }
    return (
        <div className="-mx-20 flex items-center gap-12 bg-white px-20 pt-12">
            {/* 첫 단계는 뒤로 갈 앞 단계가 없어 자리만 둔다(막대 위치가 단계마다 같게) */}
            <button
                type="button"
                aria-label="앞 단계로"
                onClick={goBack}
                disabled={index === 0}
                aria-hidden={index === 0}
                tabIndex={index === 0 ? -1 : undefined}
                className={`relative -ml-4 flex shrink-0 items-center p-4 before:absolute before:-inset-6 before:content-[''] ${
                    index === 0 ? 'invisible' : ''
                }`}>
                <BackIcon strokecolor={COLORS.black} />
            </button>
            <div
                role="progressbar"
                aria-label="가입 단계"
                aria-valuemin={0}
                aria-valuemax={STEPS.length}
                aria-valuenow={current}
                aria-valuetext={`${STEPS.length}단계 중 ${current}단계`}
                className="relative h-6 flex-1 overflow-hidden rounded-full bg-gray-200">
                <div
                    className="bg-primary-500 absolute inset-y-0 left-0 rounded-full transition-[width] duration-300"
                    style={{ width: `${(current / STEPS.length) * 100}%` }}
                />
            </div>
            <span
                aria-hidden="true"
                className="text-caption-medium text-gray-6 shrink-0 tabular-nums">
                {current}/{STEPS.length}
            </span>
        </div>
    )
}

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
            <RegisterSteps pathname={pathname} />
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
