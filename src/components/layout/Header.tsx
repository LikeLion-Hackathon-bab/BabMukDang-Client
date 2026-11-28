import { useNavigate, Link } from 'react-router-dom'
import { BackIcon, AlarmIcon } from '@/assets/icons'
import { useHeader } from '@/hooks'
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
                        aria-label="알림"
                        aria-hidden={!finalConfig.showRightButton}
                        tabIndex={finalConfig.showRightButton ? undefined : -1}
                        className={`${
                            finalConfig.showRightButton
                                ? 'visible'
                                : 'pointer-events-none invisible'
                        }`}>
                        <AlarmIcon />
                    </Link>
                )}
            </div>
        </div>
    )
}
