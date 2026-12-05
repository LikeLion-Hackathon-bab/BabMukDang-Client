import { FROM_MATCHING } from './sendFlow'
import { parseServerTime } from '@/lib/serverTime'
import { HungryIcon, InviteIcon, NotHungryIcon } from '@/assets/icons'
import { Link } from 'react-router-dom'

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
    onPick
}: {
    friend: Friend
    // 그룹 초대(TimeToEat #399)로 여러 명 고르는 중이면 초대 아이콘 대신 체크 상자
    picking?: boolean
    picked?: boolean
    onPick?: () => void
}) {
    return (
        <div className="rounded-12 flex flex-row items-center justify-between bg-white p-12">
            <Link
                to={`/friend-profile?memberId=${friend.memberId}`}
                aria-label={`${friend.userName} 프로필 보기`}
                className="flex flex-row items-center gap-13">
                {friend.hungry ? <HungryIcon /> : <NotHungryIcon />}
                <div className="flex h-full flex-col gap-8">
                    <span className="text-body1-bold">{friend.userName}</span>
                    <span
                        className={`text-caption-medium ${
                            friend.hungry ? 'text-primary-700' : 'text-gray-5'
                        }`}>
                        {friend.hungry ? `공복이에요` : '식사를 마친 상태예요'}
                    </span>
                </div>
            </Link>
            {/* 초대장 아이콘. 시연용 친구(memberId<=0)는 실제 계정이 아니라 초대할 수 없다(15번 검증 결함 3) */}
            {picking && friend.memberId > 0 ? (
                <label className="flex min-h-44 min-w-44 cursor-pointer items-center justify-center">
                    <input
                        type="checkbox"
                        checked={picked}
                        onChange={onPick}
                        aria-label={`${friend.userName} 그룹 초대에 넣기`}
                        className="accent-primary-500 size-20"
                    />
                </label>
            ) : friend.memberId > 0 ? (
                <Link
                    to={`/send-invitation/${friend.memberId}`}
                    state={FROM_MATCHING}
                    aria-label={`${friend.userName}에게 초대장 보내기`}
                    className="flex min-h-44 min-w-44 items-center justify-center">
                    <InviteIcon aria-hidden="true" />
                </Link>
            ) : (
                <span className="text-caption-medium text-gray-5 shrink-0">
                    시연용 친구예요
                </span>
            )}
        </div>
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
