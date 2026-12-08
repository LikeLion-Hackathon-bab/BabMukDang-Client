import { useNavigate, Link } from 'react-router-dom'
import { BackIcon, AlarmIcon } from '@/assets/icons'
import { useHeaderConfig, useUnreadNotificationCount } from '@/hooks'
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
    const headerConfig = useHeaderConfig()

    // config prop이 제공되면 우선 사용, 아니면 Zustand 스토어의 config 사용
    const finalConfig = config || headerConfig
    // 읽지 않은 알림 수를 종 아이콘에 표시(13번 결함 3, F25). 훅은 early return 앞에서 부른다.
    const unread = useUnreadNotificationCount()

    if (!finalConfig.visible) {
        return null
    }

    return (
        // 화면 위 머리 영역(banner)과 화면 제목(h1). 제목이 없는 화면은 각 페이지가 h1을 둔다(A5)
        // 머리 영역은 고르거나 복사할 글이 아니다. 빈 곳을 누르면 가운데 빈 칸에 글 커서가 생겨
        // 세로 막대가 보이던 문제(HD-01)를 막으려고 글 선택을 끈다.
        <header className="flex flex-row justify-between bg-white px-20 pt-15 pb-10 select-none">
            <div className="flex flex-row items-center gap-2">
                {finalConfig.left || (
                    <button
                        type="button"
                        aria-label="뒤로 가기"
                        onClick={() => navigate(-1)}
                        disabled={!finalConfig.showLeftButton}
                        aria-hidden={!finalConfig.showLeftButton}
                        tabIndex={finalConfig.showLeftButton ? undefined : -1}
                        // 아이콘은 24px 그대로 두고 누르는 곳만 사방 10px 넓혀 44px로(DS-2)
                        className={`relative flex items-center before:absolute before:-inset-10 before:content-[''] ${
                            finalConfig.showLeftButton ? 'visible' : 'invisible'
                        }`}>
                        <BackIcon strokecolor={COLORS.black} />
                    </button>
                )}
            </div>
            <div className="flex items-center">
                {finalConfig.center ||
                    (finalConfig.showCenterElement && finalConfig.title && (
                        <h1 className="text-title2-semibold">
                            {finalConfig.title}
                        </h1>
                    ))}
            </div>
            <div className="flex items-center">
                {finalConfig.right || (
                    <Link
                        to="/noti"
                        aria-label={unreadNotiLabel(unread)}
                        aria-hidden={!finalConfig.showRightButton}
                        tabIndex={finalConfig.showRightButton ? undefined : -1}
                        className={`relative before:absolute before:-inset-10 before:content-[''] ${
                            finalConfig.showRightButton
                                ? 'visible'
                                : 'pointer-events-none invisible'
                        }`}>
                        <AlarmIcon />
                        <UnreadNotiBadge count={unread} />
                    </Link>
                )}
            </div>
        </header>
    )
}
