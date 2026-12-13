import { KakaoIcon, LogoTextIcon } from '@/assets/icons'
// public 폴더의 같은 파일(앱 아이콘·파비콘·매니페스트가 쓰는 것)을 컴포넌트로 넣는다
import AppLogo from '../../../public/app_logo.svg?react'
import SplashImg from '@/assets/images/SplashImg.webp'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { isDemoLoginEnabled, socialLoginErrorMessage } from '@/apis/auth'
import {
    clearPendingServerLogout,
    flushPendingServerLogout
} from '@/apis/client'
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { startKakaoLogin } from '@/lib/kakaoLogin'
import { MEMBER_SUSPENDED_NOTICE } from '@/lib/sessionNotice'
import { SUSPENDED_PATH } from '@/lib/appealToken'
import { useAuthStore } from '@/store'
import { COLORS } from '@/constants/colors'
import { DemoLoginSheet } from './DemoLoginSheet'

export function StartRegisterPage() {
    const [demoOpen, setDemoOpen] = useState(false)
    // 첫 렌더에서 읽어 둔다. Layout의 세션 복원 실패 처리가 곧바로 /login(쿼리 없음)으로 replace 하기 때문.
    const location = useLocation()
    const [loginError] = useState(
        () =>
            socialLoginErrorMessage(window.location.search) ??
            // 로그인 복원이 연결·서버 문제로 실패했을 때 Layout이 넘긴 안내(CE-34)
            (location.state as { notice?: string } | null)?.notice ??
            null
    )
    // 탈퇴하고 막 나온 사람. 오류가 아니라 인사라서 경고로 읽지 않고, 가입 안내 대신 다시 가입하는 법을 알린다(V-08)
    const [withdrawn] = useState(
        () =>
            (location.state as { withdrawn?: boolean } | null)?.withdrawn ===
            true
    )
    // 안내는 한 번만 보인다. 새로고침해도 history.state 에 남아 낡은 안내가 다시 뜨지 않게 지운다.
    const navigate = useNavigate()
    useEffect(() => {
        if ((location.state as { notice?: string } | null)?.notice)
            navigate(
                { pathname: location.pathname, search: location.search },
                { replace: true, state: null }
            )
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    return (
        <div className="inset-x-app fixed inset-y-0 z-2000 flex flex-col items-center justify-center">
            {/* 딤드 배경 */}
            <div className="bg-dim/40 absolute inset-0 backdrop-blur-[2px]" />
            <img
                src={SplashImg}
                fetchPriority="high"
                alt=""
                className="h-full w-full object-cover"
            />
            <div className="absolute flex h-full w-full flex-col items-center justify-between px-20 pb-123">
                <div></div>
                <div className="flex flex-col items-center gap-12">
                    {/* 앱 아이콘·파비콘과 같은 로고 파일을 쓴다(BR-01). 바로 아래 글자 로고가 이름을 읽어 주므로 장식으로 둔다.
                        파일을 따로 받지 않고 코드에 넣어 첫 그림과 함께 보인다(PF-02: 글꼴 요청과 대역을 나눠 1초 늦던 LCP) */}
                    <AppLogo
                        aria-hidden="true"
                        focusable="false"
                        width={100}
                        height={100}
                        className="h-100 w-100"
                    />
                    {/* 글자 로고가 이 화면의 제목(h1). flex 로 감싸 글자 줄 높이 때문에 생기는 틈이 없게 한다 */}
                    <h1 className="flex">
                        <LogoTextIcon
                            fillcolor={COLORS.white}
                            role="img"
                            aria-label="밥먹댕"
                        />
                    </h1>
                    {/* 처음 온 사람에게 무엇을 하는 앱인지 한 줄(DS-27, DM5-12). 사진 위라 굵은 흰 글자 */}
                    <p className="text-body1-semibold text-center text-white [text-shadow:0_1px_4px_rgba(0,0,0,0.35)]">
                        친구랑 오늘 밥, 바로 밥약 잡기
                    </p>
                </div>
                <div className="flex w-full flex-col items-center gap-20">
                    {loginError && (
                        <p
                            role={withdrawn ? 'status' : 'alert'}
                            className="text-caption-medium rounded-8 bg-dim/70 px-12 py-8 text-white">
                            {loginError}
                            {loginError === MEMBER_SUSPENDED_NOTICE && (
                                <>
                                    {' '}
                                    <Link
                                        to={SUSPENDED_PATH}
                                        className="inline-flex min-h-44 items-center underline">
                                        이의 제기하기
                                    </Link>
                                </>
                            )}
                        </p>
                    )}
                    <KakaoLoginButton />
                    {isDemoLoginEnabled() && (
                        <button
                            type="button"
                            onClick={() => setDemoOpen(true)}
                            className="text-body1-semibold w-full rounded-full border border-white py-14 text-white">
                            시연 계정으로 시작
                        </button>
                    )}
                    <span className="text-caption-medium text-primary-100 text-center break-keep">
                        {withdrawn
                            ? '같은 카카오 계정으로 다시 시작하면 새 계정으로 가입돼요.'
                            : '좋아하는 메뉴를 고르면 바로 시작할 수 있어요.'}
                    </span>
                    <nav
                        aria-label="약관"
                        className="text-caption-medium flex items-center gap-4 text-white">
                        <Link
                            to="/terms/SERVICE"
                            className="min-h-44 content-center px-4 underline">
                            서비스 이용약관
                        </Link>
                        <span aria-hidden="true">·</span>
                        <Link
                            to="/terms/PRIVACY_POLICY"
                            className="min-h-44 content-center px-4 underline">
                            개인정보 처리방침
                        </Link>
                    </nav>
                </div>
            </div>
            {demoOpen && <DemoLoginSheet onClose={() => setDemoOpen(false)} />}
        </div>
    )
}

// 초대 도착 화면(InvitePage)도 같은 버튼을 쓴다
export function KakaoLoginButton({ className }: { className?: string }) {
    const href = new URL(
        '/oauth2/authorization/kakao',
        import.meta.env.VITE_SERVER_URL || window.location.origin
    ).href
    // 정리하는 동안 한 번 더 눌러도 한 번만 넘어간다.
    const leavingRef = useRef(false)
    // 카카오 화면에서 뒤로 돌아오면 브라우저가 이 화면을 그대로 되살린다. 다시 누를 수 있게 푼다.
    useEffect(() => {
        const reset = () => {
            leavingRef.current = false
        }
        window.addEventListener('pageshow', reset)
        return () => window.removeEventListener('pageshow', reset)
    }, [])
    return (
        <a
            className={`bg-kakao flex w-full cursor-pointer items-center justify-center gap-12 rounded-full py-14 pr-16 pl-17 ${className} `}
            href={href}
            onClick={e => {
                e.preventDefault()
                if (leavingRef.current) return
                leavingRef.current = true
                // 이 브라우저에 다른 계정 로그인이 남아 있으면 지우고 넘어간다(G1-03).
                void startKakaoLogin(href, {
                    // 서버에 못 알린 로그아웃이 남아 있으면 이전 refresh 쿠키부터 무효로 만든다(ST-10)
                    unregisterPush: () =>
                        flushPendingServerLogout().then(() =>
                            unregisterPushTokenBeforeLogout()
                        ),
                    clearSession: () => {
                        useAuthStore.getState().logout()
                        // 다시 로그인하러 가므로 '이 기기에서만 로그아웃' 표시를 푼다(ST-10)
                        clearPendingServerLogout()
                    },
                    go: url => window.location.assign(url)
                })
            }}>
            <KakaoIcon />
            <span className="text-body1-semibold text-gray-8">
                카카오톡으로 시작하기
            </span>
        </a>
    )
}
