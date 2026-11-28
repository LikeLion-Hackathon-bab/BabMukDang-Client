import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import {
    TabHeader,
    AnnouncementCarousel,
    InvitationToggleButton,
    RecieveInvitationList,
    AnnouncementBottomSheet,
    FriendListSection
} from '@/components'
import { BOTTOM_NAVIGATION_HEIGHT } from '@/constants/bottomNav'
import { useGetAnnouncements } from '@/query'
import { useAuthStore } from '@/store'
import { useGetInvitations } from '@/query/invitationQuery'
import { useFriendMeals } from '@/query/friendsQuery'

export function MatchingPage() {
    const [params] = useSearchParams()
    const [activeTab, setActiveTab] = useState<'announcement' | 'invitation'>(
        params.get('tab') === 'invitation' ? 'invitation' : 'announcement'
    )
    const { resetHeader, setTitle, showCenterElement, hideLeftButton } =
        useHeader()

    const tabs = [
        { key: 'announcement', label: '공고' },
        { key: 'invitation', label: '초대장' }
    ]
    useEffect(() => {
        setTitle('매칭')
        showCenterElement()
        hideLeftButton()
        return () => {
            resetHeader()
        }
    }, [])

    return (
        <div className="absolute top-0 left-0 flex h-full w-screen flex-col">
            <TabHeader
                tabs={tabs}
                activeTab={activeTab}
                onTabChange={tab =>
                    setActiveTab(tab as 'announcement' | 'invitation')
                }
            />
            {activeTab === 'announcement' ? (
                <AnnouncementTab />
            ) : (
                <InvitationTab />
            )}
        </div>
    )
}

function AnnouncementTab() {
    const userId = useAuthStore(state => state.userId)
    const {
        data: announcements = [],
        isLoading,
        error,
        refetch
    } = useGetAnnouncements()
    const myAnnouncements =
        announcements.find(post => post.author.authorId === Number(userId)) ??
        null
    if (isLoading) return <p>공고를 불러오는 중…</p>
    if (error)
        return <button onClick={() => refetch()}>공고 다시 불러오기</button>
    return (
        <div className="bg-primary-100 flex h-full flex-col justify-center pb-90">
            <div className="flex flex-1 flex-col justify-center pb-90">
                <AnnouncementCarousel announcements={announcements} />
                <AnnouncementBottomSheet
                    isAdd={myAnnouncements === null}
                    myAnnouncement={myAnnouncements || null}
                />
            </div>
        </div>
    )
}

function InvitationTab() {
    const { data: invitations } = useGetInvitations()
    const { data: friendMeals } = useFriendMeals()
    console.log('invitations', invitations)
    console.log('friendMeals', friendMeals)
    return (
        <div
            className={`flex flex-col gap-40 px-20 pt-18 pb-${BOTTOM_NAVIGATION_HEIGHT}`}>
            {/* 식사 상태 토글 버튼 */}
            <div className="flex flex-col gap-16">
                <InvitationToggleButton />
                <RecieveInvitationList invitations={invitations?.data || []} />
            </div>
            <div className="flex flex-col items-center justify-center pb-10">
                <FriendListSection friendList={friendMeals?.data || []} />
            </div>
        </div>
    )
}
