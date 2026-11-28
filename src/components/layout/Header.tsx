import { useNavigate, Link } from 'react-router-dom'
import { BackIcon, AlarmIcon } from '@/assets/icons'
import { useHeader, useUnreadNotificationCount } from '@/hooks'
import {
    UnreadNotiBadge,
    unreadNotiLabel
} from '@/components/features/notification'
import { COLORS } from '@/constants/colors'

interface HeaderProps {
    title?: string
    config?: any // 기존 props 호환성을 위해 유지
}

export function Header({ title, config }: HeaderProps) {
    const navigate = useNavigate()
    const headerConfig = useHeader().config

    // config prop이 제공되면 우선 사용, 아니면 Zustand 스토어의 config 사용
    const finalConfig = config || headerConfig
    // 읽지 않은 알림 수를 종 아이콘에 표시(13번 결함 3, F25). 훅은 early return 앞에서 부른다.
    const unread = useUnreadNotificationCount()

    if (!finalConfig.visible) {
        return null
    }

    return (
        <div className="flex flex-row justify-between bg-white px-20 pt-15 pb-10">
            <div className="flex flex-row items-center gap-2">
                {finalConfig.left || (
                    <button
                        type="button"
                        aria-label="뒤로 가기"
                        onClick={() => navigate(-1)}
                        disabled={!finalConfig.showLeftButton}
                        aria-hidden={!finalConfig.showLeftButton}
                        tabIndex={finalConfig.showLeftButton ? undefined : -1}
                        className={`flex items-center ${
                            finalConfig.showLeftButton ? 'visible' : 'invisible'
                        }`}>
                        <BackIcon strokecolor={COLORS.black} />
                    </button>
                )}
            </div>
            <div className="flex items-center">
                {finalConfig.center ||
                    (finalConfig.showCenterElement && (
                        <span className="text-title2-semibold">
                            {finalConfig.title || ''}
                        </span>
                    ))}
            </div>
            <div className="flex items-center">
                {finalConfig.right || (
                    <Link
                        to="/noti"
                        aria-label={unreadNotiLabel(unread)}
                        aria-hidden={!finalConfig.showRightButton}
                        tabIndex={finalConfig.showRightButton ? undefined : -1}
                        className={`relative ${
                            finalConfig.showRightButton
                                ? 'visible'
                                : 'pointer-events-none invisible'
                        }`}>
                        <AlarmIcon />
                        <UnreadNotiBadge count={unread} />
                    </Link>
                )}
            </div>
        </div>
    )
}
