import { EmptyState } from '@/components/shared/EmptyState'

// 시안 1232:25287(알림)·1232:25503(동네 소식) 빈 상태. 공통 빈 화면 모양(DS-20)
export function EmptyNotiView({ isMatching }: { isMatching: boolean }) {
    return (
        <div className="flex h-full flex-col items-center justify-center pb-90">
            <EmptyState
                icon="noti"
                title={
                    isMatching
                        ? '도착한 알림이 없어요'
                        : '업데이트 된 동네 소식이 없어요'
                }
                description="다음에 좋은 소식 알려드릴게요!"
            />
        </div>
    )
}
