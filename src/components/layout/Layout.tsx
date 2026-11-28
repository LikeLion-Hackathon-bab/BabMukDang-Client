import { useEffect } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'

import { restoreSession } from '@/apis/client'
import { Header, BottomNavigation } from '@/components'
import { useAuthStore } from '@/store'
import { useGetMyProfile } from '@/query'

export function Layout() {
    const { userId, username, setUserId, setUsername, setProfile } =
        useAuthStore()
    const { data: myProfile, refetch } = useGetMyProfile()
    const navigate = useNavigate()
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
            if (active) navigate('/login', { replace: true })
        })
        return () => {
            active = false
        }
    }, [])
    return (
        <div className="bg-gray-1 flex h-screen min-h-screen w-screen min-w-screen flex-col">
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
