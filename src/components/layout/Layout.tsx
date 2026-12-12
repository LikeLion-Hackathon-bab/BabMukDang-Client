import {
    Suspense,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ReactNode
} from 'react'
import {
    Outlet,
    useLocation,
    useNavigate,
    useNavigationType
} from 'react-router-dom'

import { restoreSession } from '@/apis/client'
import { isDemoLoginEnabled } from '@/apis/auth'
import { Header } from '@/components/layout/Header'
import { BottomNavigation } from '@/components/layout/BottomNavigation'
import { GlobalNotice } from '@/components/shared/GlobalNotice'
import { useAuthStore, useNoticeStore } from '@/store'
import { useGetMyProfile, useOnboardingStatus } from '@/query'
import { useMyAgreements } from '@/query/termsQuery'
import {
    shouldLeaveSignup,
    shouldSendToOnboarding
} from '@/lib/onboardingGuard'
import {
    TERMS_AGREE_PATH,
    isPublicTermsPath,
    shouldSendToTerms
} from '@/lib/termsGuard'
import {
    MEMBER_SUSPENDED_NOTICE,
    sessionRestoreNotice
} from '@/lib/sessionNotice'
import { SUSPENDED_PATH, isSuspendedPath } from '@/lib/appealToken'
import { rememberResumeFrom, takeResumePath } from '@/lib/resumeAfterLogin'
import { isInviteLandingPath } from '@/lib/inviteLanding'
import { useRouteEnter } from '@/hooks/useRouteEnter'
import { hidesBottomNav, hidesHeader } from './navRules'
import { RouteFallback } from './RouteFallback'
import { useMainScrollRestore } from '@/hooks/useMainScrollRestore'
import { appUpdate, shouldReloadOnNavigate } from '@/lib/appUpdate'
import { UPDATE_NOTICE_COPY } from '@/lib/serviceWorkerRegistration'
import { usePushNotificationOpen } from '@/components/features/notification/usePushNotificationOpen'

// Layout 이 마지막으로 본 경로. 다른 레이아웃에 다녀와도 남는다(C-SWUP1).
let lastLayoutPath: string | null = null

export function Layout() {
    const { userId, username, setUserId, setUsername, setProfile } =
        useAuthStore()
    const { data: myProfile, refetch } = useGetMyProfile()
    const navigate = useNavigate()
    const location = useLocation()
    // 푸시 알림을 눌러 온 이동(열린 창 메시지·새 창 /noti?pushOpen=)을 알림함과 같은 순서로 연다(C-GP4)
    usePushNotificationOpen()
    useEffect(() => {
        if (!userId && !username) {
            if (myProfile) {
                setUserId(myProfile.data.memberId.toString())
                setUsername(myProfile.data.userName)
                setProfile({
                    profileImageUrl: myProfile.data.profileImageUrl,
                    userName: myProfile.data.userName,
                    bio: myProfile.data.bio,
                    meetingCount: myProfile.data.meetingCount
                })
            } else {
                refetch()
            }
        }
    }, [myProfile])
    useEffect(() => {
        if (useAuthStore.getState().accessToken) {
            // 저장된 토큰으로 바로 시작한 경우에도(재인증 뒤 돌아온 탭) 맡겨 둔 화면으로 보낸다
            const resume = takeResumePath()
            if (resume) navigate(resume, { replace: true })
            return
        }
        let active = true
        restoreSession()
            .then(() => {
                // 재인증하러 카카오에 다녀온 경우(탈퇴 등) 원래 화면으로 돌려보낸다
                const resume = takeResumePath()
                if (active && resume) navigate(resume, { replace: true })
            })
            .catch(e => {
                // 약관 보기는 로그인 전에도 연다(로그인 화면의 약관 링크).
                if (isPublicTermsPath(window.location.pathname)) return
                // 초대 링크 도착 화면은 로그인 전에 누가 초대했는지 먼저 보여 준다(A-08). 로그인 버튼이 그 화면에 있다
                if (isInviteLandingPath(window.location.pathname)) return
                // 정지 안내 화면은 로그인 없이 연다(C-UX14)
                if (isSuspendedPath(window.location.pathname)) return
                // 쿼리를 유지한다: Spring이 로그인 실패를 /?error=social_login_failed 처럼 알려 주므로(N4)
                // 쿼리를 버리면 로그인 화면이 실패 안내를 띄우지 못한다.
                // 연결·서버 문제면 로그인이 풀린 게 아니므로 그 이유를 함께 넘긴다(CE-34).
                if (!active) return
                // 정지된 계정이면 로그인 화면 대신 정지 안내(이의 제기) 화면으로
                if (sessionRestoreNotice(e) === MEMBER_SUSPENDED_NOTICE) {
                    navigate(SUSPENDED_PATH, { replace: true })
                    return
                }
                // 공유·알림 링크로 바로 들어왔으면 로그인하고 와서 그 화면으로 돌아간다(FL-02)
                rememberResumeFrom(
                    window.location.pathname,
                    window.location.search
                )
                navigate(
                    { pathname: '/login', search: location.search },
                    {
                        replace: true,
                        state: { notice: sessionRestoreNotice(e) }
                    }
                )
            })
        return () => {
            active = false
        }
    }, [])
    // 스크롤은 창이 아니라 <main>이 하므로 브라우저가 위치를 되돌려 주지 않는다.
    // 새 화면으로 갈 때(PUSH·REPLACE)는 맨 위에서 시작하고, 뒤로 가기(POP)는 보던 위치로 되돌린다(ST-01).
    const mainRef = useRef<HTMLElement>(null)
    const navType = useNavigationType()
    useMainScrollRestore(mainRef, location, navType)
    // 새 버전이 자리 잡은 뒤 아래 탭 첫 화면으로 옮기면 새로 불러와 새 코드로 바꾼다(C-SWUP1).
    // 주소는 이미 바뀌었으므로 새로 불러오면 가려던 화면이 열린다.
    // 이전 경로는 모듈 변수라 다른 레이아웃(조율방 등)에서 들어와 Layout 이 새로 그려질 때도 비교된다.
    useEffect(() => {
        const from = lastLayoutPath
        lastLayoutPath = location.pathname
        const update = useNoticeStore.getState()
        if (
            shouldReloadOnNavigate(
                appUpdate.ready,
                from,
                location.pathname,
                Boolean(update.message) && update.message !== UPDATE_NOTICE_COPY
            )
        )
            window.location.reload()
    }, [location.pathname])
    // 새 화면은 짧게 흐렸다가 보인다(useRouteEnter)
    useRouteEnter(mainRef, location.pathname)
    // 가입 입력을 마치지 않은 회원이 주소로 다른 화면에 들어오면 가입 화면으로 보낸다(G1-01).
    // 확인 요청이 실패하면 보내지 않는다(연결 문제로 가입한 회원을 막지 않게).
    const accessToken = useAuthStore(state => state.accessToken)
    const { data: onboarded } = useOnboardingStatus(!!accessToken)
    // 필수 약관에 동의하지 않은 회원(가입 첫 단계, 또는 약관이 바뀐 기존 회원)은 약관 화면이 먼저다(E2E-01).
    // 확인 요청이 실패하면 보내지 않는다. 서버가 가입 저장 때 다시 확인한다.
    const { data: agreements } = useMyAgreements(!!accessToken)
    useEffect(() => {
        if (
            shouldSendToTerms(agreements?.allRequiredAgreed, location.pathname)
        ) {
            navigate(TERMS_AGREE_PATH, {
                replace: true,
                state: { from: location.pathname + location.search }
            })
            return
        }
        // 가입을 마친 회원이 주소·뒤로 가기로 가입 단계에 오면 홈으로 보낸다(A-03). 기록을 남기지 않는다.
        if (
            shouldLeaveSignup(onboarded, location.pathname, {
                loggedIn: !!accessToken,
                allRequiredAgreed: agreements?.allRequiredAgreed,
                demoLogin: isDemoLoginEnabled()
            })
        ) {
            navigate('/', { replace: true })
            return
        }
        if (agreements?.allRequiredAgreed === false) return
        if (shouldSendToOnboarding(onboarded, location.pathname))
            navigate('/onboarding', { replace: true })
    }, [
        agreements?.allRequiredAgreed,
        onboarded,
        accessToken,
        location.pathname,
        navigate
    ])
    const notice = useNoticeStore(s => s.message)
    const [contentShown, setContentShown] = useState(false)
    // 대기실·완료 화면 바탕은 흰색(시안 1881:13900, 1983:7358). 투표 단계는 회색 그대로
    const whitePage =
        /^\/(announcement|invitation)\/(waiting|finish)(\/|$)/.test(
            location.pathname
        )
    return (
        // 높이는 실제 보이는 화면(dvh), 폭은 휴대폰 폭까지만(태블릿·PC에서는 가운데). main.css 앱 틀 참고(MB-02·MB-05)
        <div
            className={`${whitePage ? 'bg-white' : 'bg-gray-1'} h-app-screen w-app mx-auto flex flex-col`}>
            {/* Header: 늘 숨기는 화면은 경로표로 첫 그림부터 빼서 본문이 튀지 않게 한다(PF-01) */}
            {!hidesHeader(location.pathname, location.search) && <Header />}
            {/* Main Content */}
            {/* 아래 여백 = 실제 하단 내비 높이(BottomNavigation이 알림). 없으면 예전 값 5.625rem. */}
            <main
                ref={mainRef}
                className="relative flex-1 overflow-x-hidden overflow-y-auto px-20 pb-[var(--bottom-nav-height,5.625rem)]">
                {/* 화면 코드를 받는 동안에도 머리줄과 뼈대를 먼저 그린다(PF-03) */}
                <Suspense
                    fallback={<RouteFallback pathname={location.pathname} />}>
                    <ContentShown onShown={setContentShown}>
                        <Outlet />
                    </ContentShown>
                </Suspense>
            </main>
            {/* Bottom Navigation */}
            {/* 화면이 그려진 뒤에 그린다. 화면 코드를 받는 동안 탭 글자를 먼저 그리면 웹 글꼴을 먼저 받기 시작해
                느린 망에서 내용이 1초 늦어졌다(RouteFallback 참고). 그려진 화면과 같은 프레임에 나타난다. */}
            {!hidesBottomNav(location.pathname) && contentShown && (
                <BottomNavigation />
            )}
            {/* 화면을 옮긴 뒤에도 보여야 하는 안내(광고성 정보 수신 결과, 홈 숨기기 되돌리기 등).
                안내가 있을 때만 그린다. 늘 두면 화면마다 알림 상자(role=status)가 하나 더 생긴다. */}
            {notice && <GlobalNotice />}
        </div>
    )
}

// 안쪽 화면이 실제로 그려졌는지 알린다. 화면 코드를 기다리는(Suspense) 동안에는 이 효과가 돌지 않는다.
// 그려지면 같은 프레임 안(그리기 전)에 알리므로 하단 탭이 화면과 함께 나타난다.
function ContentShown({
    onShown,
    children
}: {
    onShown: (shown: boolean) => void
    children: ReactNode
}) {
    useLayoutEffect(() => {
        onShown(true)
        return () => onShown(false)
    }, [onShown])
    return children
}
