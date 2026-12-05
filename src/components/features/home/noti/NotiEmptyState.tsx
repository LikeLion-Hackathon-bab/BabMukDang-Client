import { EmptyState } from '@/components/shared/EmptyState'

// 시안 1232:25287(알림)·1232:25503(동네 소식) 빈 상태. 공통 빈 화면 모양(DS-20).
// 하단 내비가 없는 화면이라 남은 높이의 가운데에 둔다(시안은 가운데보다 조금 아래).
export function NotiEmptyState({
    variant = 'noti'
}: {
    variant?: 'noti' | 'local'
}) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center pt-24">
            <EmptyState
                icon="noti"
                title={
                    variant === 'noti'
                        ? '도착한 알림이 없어요'
                        : '업데이트 된 동네 소식이 없어요'
                }
                description="다음에 좋은 소식 알려드릴게요!"
            />
        </div>
    )
}
