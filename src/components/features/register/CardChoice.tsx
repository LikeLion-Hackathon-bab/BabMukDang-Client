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
                // 시안 2329:13915·14004: 미선택 연회색(gray-1), 선택 흰 바탕+주황 테두리. 흰 화면 위에 놓인다.
                selected
                    ? 'shadow-drop-1 border-primary-500 border bg-white'
                    : 'bg-gray-1 border border-transparent',
                className
            )}
            onClick={onToggle}
            // onTouchEnd={onToggle}
        >
            <span className="text-body1-bold text-gray-8">{label}</span>
        </button>
    )
}
