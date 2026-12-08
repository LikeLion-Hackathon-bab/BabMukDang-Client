import {
    SwipeableCard,
    MatchingInviteNotiCard,
    NotiEmptyState
} from '@/components'

type MatchingInviteNoti = {
    id: number
    type: 'invitation' | 'announcement'
    title: string
    time: string
    message: string
    period: string
    imageUrl: string
}
export function MatchingInviteList({
    matchingNotis,
    handleDeleteMatchingNoti,
    handleMatchingInviteNotiClick
}: {
    matchingNotis: MatchingInviteNoti[]
    handleDeleteMatchingNoti: (id: number) => void
    handleMatchingInviteNotiClick: (type: 'invitation' | 'announcement') => void
}) {
    if (matchingNotis.length === 0) {
        return <NotiEmptyState className="h-full pt-0 pb-90" />
    }
    return (
        <div className="flex flex-col">
            {matchingNotis.map(noti => (
                <SwipeableCard
                    key={noti.id}
                    onDelete={() => handleDeleteMatchingNoti(noti.id)}>
                    <MatchingInviteNotiCard
                        noti={noti}
                        onClick={() => handleMatchingInviteNotiClick(noti.type)}
                    />
                </SwipeableCard>
            ))}
        </div>
    )
}
