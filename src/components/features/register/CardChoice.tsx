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
                // 시안 2329:13915·14004: 미선택 연회색(gray-1), 선택 흰 바탕+주황 테두리. 테두리는 흰 바탕 대비 3:1을 넘게
                // primary-main 2px(시안 primary-500 1px 은 2.8:1).
                selected
                    ? 'shadow-drop-1 border-primary-main border-2 bg-white'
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
