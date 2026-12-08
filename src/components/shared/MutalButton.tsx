import { BackIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'

import { buttonClass } from './buttonStyle'

export function MutalButton({
    text,
    className,
    onClick,
    hasArrow = false
}: {
    text: string
    className?: string
    onClick?: () => void
    hasArrow?: boolean
}) {
    return (
        <button
            className={`bg-gray-7 relative flex w-full cursor-pointer items-center justify-center rounded-full py-14 pr-16 pl-17 ${className} `}
            type="button"
            onClick={onClick}>
            <span className="text-title2-semibold text-white">{text}</span>
            {hasArrow && (
                <BackIcon
                    className="absolute right-16 rotate-180"
                    strokecolor={COLORS.gray1}
                />
            )}
        </button>
    )
}

// 작은 주 버튼. 모양은 buttonStyle 규칙(진회색, md 44px) 하나를 따른다(C-UI3).
// 처리 중(busy)에는 누르지 못하게 막고 비활성 회색으로 보인다(투명도는 쓰지 않는다).
export function MutalButtonSmall({
    text,
    className,
    onClick,
    busy = false
}: {
    text: string
    className?: string
    onClick?: () => void
    // 확인·처리 중에는 누르지 못하게 막고 보조기기에 알린다
    busy?: boolean
}) {
    return (
        <button
            className={`w-full ${buttonClass({ size: 'md', off: busy })} ${className ?? ''}`}
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={onClick}>
            {text}
        </button>
    )
}
