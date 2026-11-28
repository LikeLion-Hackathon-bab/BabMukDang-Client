import { cn } from '@/lib/utils'

export function CardChoice({
    label,
    selected,
    onToggle,
    className
}: {
    label: string
    selected: boolean
    onToggle: () => void
    className?: string
}) {
    return (
        <button
            type="button"
            // 스크린리더가 선택 여부를 알 수 있게(검증 11 항목 6)
            aria-pressed={selected}
            className={cn(
                'rounded-12 flex aspect-square w-full max-w-110 flex-col items-center justify-center',
                selected
                    ? 'shadow-drop-1 border-primary-500 border bg-white'
                    : 'bg-gray-2'
            )}
            onClick={onToggle}
            // onTouchEnd={onToggle}
        >
            <span
                className={cn(
                    'text-body1-semibold',
                    selected ? 'text-primary-main' : 'text-black'
                )}>
                {label}
            </span>
        </button>
    )
}
