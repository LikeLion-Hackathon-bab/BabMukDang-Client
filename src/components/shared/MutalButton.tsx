import { BackIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'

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
            className={`bg-gray-7 flex w-full cursor-pointer items-center justify-center rounded-full py-10 disabled:cursor-default disabled:opacity-60 ${className} `}
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            onClick={onClick}>
            <span className="text-body1-semibold text-white">{text}</span>
        </button>
    )
}
