import { FROM_MATCHING } from './sendFlow'
import { parseServerTime } from '@/lib/serverTime'
import { HungryIcon, InviteIcon, NotHungryIcon } from '@/assets/icons'
import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { MemberTag } from '@/components/shared/MemberTag'
import { memberTag } from '@/lib/memberTag'

type Friend = {
    memberId: number
    userName: string
    profileImageUrl: string
    hungry: boolean
    label: string
}
export function FriendCard({
    friend,
    picking = false,
    picked = false,
    onPick,
    showTag = false
}: {
    friend: Friend
    // 그룹 초대(TimeToEat #399)로 여러 명 고르는 중이면 초대 아이콘 대신 체크 상자
    picking?: boolean
    picked?: boolean
    onPick?: () => void
    // 같은 이름 친구가 있으면 이름 옆 구분 번호(A-07)
    showTag?: boolean
}) {
    const pickable = picking && friend.memberId > 0
    const label = showTag
        ? `${friend.userName} ${memberTag(friend.memberId)}`
        : friend.userName
    return (
        <CardRow pickable={pickable}>
            <ProfileArea
                friend={friend}
                linked={!pickable}>
                {friend.hungry ? <HungryIcon /> : <NotHungryIcon />}
                <div className="flex h-full flex-col gap-8">
                    <span className="text-body1-bold flex min-w-0 flex-wrap items-baseline gap-x-4">
                        <span className="min-w-0 break-words">
                            {friend.userName}
                        </span>
                        {showTag && <MemberTag memberId={friend.memberId} />}
                    </span>
                    <span
                        className={`text-caption-medium ${
                            friend.hungry ? 'text-primary-700' : 'text-gray-5'
                        }`}>
                        {friend.hungry ? `공복이에요` : '식사를 마친 상태예요'}
                    </span>
                </div>
            </ProfileArea>
            {/* 초대장 아이콘. 시연용 친구(memberId<=0)는 실제 계정이 아니라 초대할 수 없다(15번 검증 결함 3) */}
            {pickable ? (
                <span className="flex min-h-44 min-w-44 items-center justify-center">
                    {/* scroll-mb: 키보드로 옮겨 다닐 때 아래 고정 버튼에 가리지 않게 그만큼 띄워 스크롤한다. 초점을 받는 체크 상자에 둔다 */}
                    <input
                        type="checkbox"
                        checked={picked}
                        onChange={onPick}
                        aria-label={`${label} 그룹 초대에 넣기`}
                        className="accent-primary-500 size-20 scroll-mb-120"
                    />
                </span>
            ) : friend.memberId > 0 ? (
                <Link
                    to={`/send-invitation/${friend.memberId}`}
                    state={FROM_MATCHING}
                    aria-label={`${label}에게 초대장 보내기`}
                    className="flex min-h-44 min-w-44 items-center justify-center">
                    <InviteIcon aria-hidden="true" />
                </Link>
            ) : (
                <span className="text-caption-medium text-gray-5 shrink-0">
                    시연용 친구예요
                </span>
            )}
        </CardRow>
    )
}

// 고르기 모드에서는 줄 전체가 체크 상자의 label 이다. 어디를 눌러도 고르고, 프로필로 가지 않는다(C-03).
function CardRow({
    pickable,
    children
}: {
    pickable: boolean
    children: ReactNode
}) {
    const className =
        'rounded-12 flex flex-row items-center justify-between bg-white p-12'
    return pickable ? (
        <label className={`${className} cursor-pointer`}>{children}</label>
    ) : (
        <div className={className}>{children}</div>
    )
}

function ProfileArea({
    friend,
    linked,
    children
}: {
    friend: Friend
    linked: boolean
    children: ReactNode
}) {
    const className = 'flex flex-row items-center gap-13'
    return linked ? (
        <Link
            to={`/friend-profile?memberId=${friend.memberId}`}
            aria-label={`${friend.userName} 프로필 보기`}
            className={className}>
            {children}
        </Link>
    ) : (
        <div className={className}>{children}</div>
    )
}

const calculateHungryTime = (lastActive: string) => {
    const now = new Date()
    const lastActiveDate = parseServerTime(lastActive)
    const diffTime = Math.abs(now.getTime() - lastActiveDate.getTime())
    const diffHours = Math.ceil(diffTime / (1000 * 60 * 60))
    if (diffHours > 24) {
        return '24시간 이상'
    }
    return `${diffHours}시간`
}
