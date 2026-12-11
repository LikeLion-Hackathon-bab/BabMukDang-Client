import { cn } from '@/lib/utils'

// 불러오는 중·불러오기 실패를 빈 화면과 구별해 보여 준다(CE-12, CE-13, CE-65).
// 문구 형식: "X를 불러오는 중…", "X를 불러오지 못했어요." + "다시 불러오기"
export function LoadingText({
    text,
    className,
    delay = true
}: {
    text: string
    className?: string
    // 옆에 다른 버튼이 바로 보이는 자리처럼 문구만 늦게 나오면 어색한 곳은 false
    delay?: boolean
}) {
    return (
        <p
            role="status"
            // 빨리 끝나는 요청에서 문구가 번쩍이지 않게 스켈레톤과 같이 0.15초 뒤에 보인다(모든 LoadingText 기본값)
            className={cn(
                delay && 'skeleton-delay',
                'text-body2-medium text-gray-5 py-40 text-center',
                className
            )}>
            {text}
        </p>
    )
}

export function LoadError({
    text,
    onRetry,
    className
}: {
    text: string
    onRetry: () => void
    className?: string
}) {
    return (
        <div
            className={cn(
                'flex flex-col items-center gap-12 py-40 text-center',
                className
            )}>
            <p
                role="alert"
                className="text-body2-medium text-gray-6">
                {text}
            </p>
            <button
                type="button"
                className="rounded-12 text-body2-semibold text-gray-7 border-gray-3 min-h-44 border bg-white px-16"
                onClick={onRetry}>
                다시 불러오기
            </button>
        </div>
    )
}
