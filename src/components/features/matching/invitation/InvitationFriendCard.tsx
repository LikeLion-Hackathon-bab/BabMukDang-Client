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
export function FriendCard({ friend }: { friend: Friend }) {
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
                            friend.hungry ? 'text-primary-500' : 'text-gray-4'
                        }`}>
                        {friend.hungry ? `공복이에요` : '식사를 마친 상태예요'}
                    </span>
                </div>
            </Link>
            {/* 초대장 아이콘. 시연용 친구(memberId<=0)는 실제 계정이 아니라 초대할 수 없다(15번 검증 결함 3) */}
            {friend.memberId > 0 ? (
                <Link
                    to={`/send-invitation/${friend.memberId}`}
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
