import { EmptyState } from '@/components/shared/EmptyState'
import { cn } from '@/lib/utils'

// 시안 1232:25287(알림)·1232:25503(동네 소식) 빈 상태. 공통 빈 화면 모양(DS-20).
// 알림함 전체가 빈 때와 동네 소식 목록이 빈 때 모두 이 하나를 쓴다(C-UI1, 예전 EmptyNotiView 합침).
// 기본: 하단 내비가 없는 화면이라 남은 높이의 가운데에 둔다(시안은 가운데보다 조금 아래).
export function NotiEmptyState({
    variant = 'noti',
    className
}: {
    variant?: 'noti' | 'local'
    // 놓이는 자리에 맞춘 바깥 배치(예: 목록 안에서는 h-full pb-90)
    className?: string
}) {
    return (
        <div
            className={cn(
                'flex flex-1 flex-col items-center justify-center pt-24',
                className
            )}>
            <EmptyState
                icon="noti"
                title={
                    variant === 'noti'
                        ? '도착한 알림이 없어요'
                        : '업데이트된 동네 소식이 없어요'
                }
                description="다음에 좋은 소식 알려드릴게요!"
            />
        </div>
    )
}
