import { ArrowForwardIcon } from '@/assets/icons'
import { cn } from '@/lib/utils'

export function NextButton({
    onClick,
    className,
    disabled = false,
    busy = false
}: {
    onClick: () => void
    className?: string
    /** 저장 중이거나 이미 저장을 마쳐 더 누르면 안 될 때 */
    disabled?: boolean
    /** 저장 요청이 진행 중일 때. 화면 읽기 도구에 "처리 중"으로 알린다 */
    busy?: boolean
}) {
    return (
        <button
            type="button"
            className={cn(
                'rounded-30 bg-gray-7 right-app-20 fixed bottom-40 flex items-center gap-10 px-16 py-12',
                'disabled:cursor-not-allowed disabled:opacity-60',
                className
            )}
            disabled={disabled}
            aria-busy={busy || undefined}
            onClick={onClick}>
            <span className="text-body1-semibold text-white">다음</span>
            <ArrowForwardIcon />
        </button>
    )
}
