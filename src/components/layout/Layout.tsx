import { useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'

import { restoreSession } from '@/apis/client'
import { Header, BottomNavigation } from '@/components'
import { useAuthStore } from '@/store'
import { useGetMyProfile } from '@/query'

export function Layout() {
    const { userId, username, setUserId, setUsername, setProfile } =
        useAuthStore()
    const { data: myProfile, refetch } = useGetMyProfile()
    const navigate = useNavigate()
    const location = useLocation()
    useEffect(() => {
        console.log('myProfile', myProfile, userId, username)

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
                console.log(myProfile.data)
            } else {
                refetch()
            }
        }
    }, [myProfile])
    useEffect(() => {
        if (useAuthStore.getState().accessToken) return
        let active = true
        restoreSession().catch(() => {
            // 쿼리를 유지한다: Spring이 로그인 실패를 /?error=social_login_failed 처럼 알려 주므로(N4)
            // 쿼리를 버리면 로그인 화면이 실패 안내를 띄우지 못한다.
            if (active)
                navigate(
                    { pathname: '/login', search: location.search },
                    { replace: true }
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
        <div
            className={`${whitePage ? 'bg-white' : 'bg-gray-1'} flex h-screen min-h-screen w-screen min-w-screen flex-col`}>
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
