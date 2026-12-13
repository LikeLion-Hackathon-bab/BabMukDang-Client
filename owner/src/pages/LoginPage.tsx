import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { KakaoIcon } from '@/assets/icons'
import { socialLoginErrorMessage } from '@/apis/auth'
import {
    clearPendingServerLogout,
    flushPendingServerLogout
} from '@/apis/client'
import { startKakaoLogin } from '@/lib/kakaoLogin'
import { useAuthStore } from '@/store'
import { ownerKakaoLoginUrl } from '@owner/lib/login'

export function LoginPage() {
    const location = useLocation()
    const error = socialLoginErrorMessage(location.search)
    const notice = (location.state as { notice?: string } | null)?.notice
    const leaving = useRef(false)
    useEffect(() => {
        const reset = () => {
            leaving.current = false
        }
        window.addEventListener('pageshow', reset)
        return () => window.removeEventListener('pageshow', reset)
    }, [])
    const href = ownerKakaoLoginUrl()

    return (
        <div className="w-app mx-auto flex min-h-dvh flex-col justify-between bg-white px-20 pt-80 pb-40">
            <div className="flex flex-col items-center gap-16 text-center">
                <img
                    src="/owner_logo.svg"
                    alt=""
                    className="h-88 w-88"
                />
                <h1 className="text-title1-bold text-gray-8">밥먹댕 사장님</h1>
                <p className="text-body2-medium text-gray-6 break-keep">
                    가게 소식을 올리고, 손님 쿠폰을 확인해요.
                    <br />
                    밥먹댕을 쓰는 근처 손님에게 바로 보여요.
                </p>
            </div>
            <div className="flex flex-col gap-12">
                {(error || notice) && (
                    <p
                        role="alert"
                        className="text-body2-medium text-primary-700 text-center">
                        {error ?? notice}
                    </p>
                )}
                <a
                    href={href}
                    onClick={e => {
                        e.preventDefault()
                        if (leaving.current) return
                        leaving.current = true
                        void startKakaoLogin(href, {
                            // 사장님 웹은 푸시를 쓰지 않는다. 못 알린 로그아웃만 먼저 보낸다.
                            unregisterPush: () => flushPendingServerLogout(),
                            clearSession: () => {
                                useAuthStore.getState().logout()
                                clearPendingServerLogout()
                            },
                            go: url => window.location.assign(url)
                        })
                    }}
                    className="bg-kakao flex w-full items-center justify-center gap-12 rounded-full py-14">
                    <KakaoIcon />
                    <span className="text-body1-semibold text-gray-8">
                        카카오로 시작하기
                    </span>
                </a>
                <p className="text-caption-medium text-gray-5 text-center break-keep">
                    밥먹댕 앱과 같은 카카오 계정을 써도 돼요.
                </p>
            </div>
        </div>
    )
}
