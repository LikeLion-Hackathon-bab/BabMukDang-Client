import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { restoreSession } from '@/apis/client'
import { Header, BottomNavigation } from '@/components'
import { useAuthStore } from '@/store'
import { useGetMyProfile } from '@/query'
import { sessionRestoreNotice } from '@/lib/sessionNotice'
import { takeResumePath } from '@/lib/resumeAfterLogin'

export function Layout() {
    const { userId, username, setUserId, setUsername, setProfile } =
        useAuthStore()
    const { data: myProfile, refetch } = useGetMyProfile()
    const navigate = useNavigate()
    const location = useLocation()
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
                // 쿼리를 유지한다: Spring이 로그인 실패를 /?error=social_login_failed 처럼 알려 주므로(N4)
                // 쿼리를 버리면 로그인 화면이 실패 안내를 띄우지 못한다.
                // 연결·서버 문제면 로그인이 풀린 게 아니므로 그 이유를 함께 넘긴다(CE-34).
                if (active)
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
    // 대기실·완료 화면 바탕은 흰색(시안 1881:13900, 1983:7358). 투표 단계는 회색 그대로
    const whitePage =
        /^\/(announcement|invitation)\/(waiting|finish)(\/|$)/.test(
            location.pathname
        )
    return (
        // 높이는 실제 보이는 화면(dvh), 폭은 휴대폰 폭까지만(태블릿·PC에서는 가운데). main.css 앱 틀 참고(MB-02·MB-05)
        <div
            className={`${whitePage ? 'bg-white' : 'bg-gray-1'} h-app-screen w-app mx-auto flex flex-col`}>
            {/* Header */}
            <Header />
            {/* Main Content */}
            {/* 아래 여백 = 실제 하단 내비 높이(BottomNavigation이 알림). 없으면 예전 값 5.625rem. */}
            <main className="relative flex-1 overflow-x-hidden overflow-y-auto px-20 pb-[var(--bottom-nav-height,5.625rem)]">
                <Outlet />
            </main>
            {/* Bottom Navigation */}
            <BottomNavigation />
        </div>
    )
}
