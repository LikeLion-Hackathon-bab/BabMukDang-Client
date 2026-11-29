import { EmptyViewNotiIcon } from '@/assets/icons'

// 시안 1232:25287(알림)·1232:25503(동네 소식) 빈 상태: 알람 그래픽 + 두 줄 문구.
// 하단 내비가 없는 화면이라 남은 높이의 가운데에 둔다(시안은 가운데보다 조금 아래).
export function NotiEmptyState({
    variant = 'noti'
}: {
    variant?: 'noti' | 'local'
}) {
    return (
        <div
            role="status"
            className="flex flex-1 flex-col items-center justify-center pt-24">
            <EmptyViewNotiIcon
                aria-hidden
                className="mb-17"
            />
            <p className="text-body1-semibold text-gray-5 mb-6 text-center">
                {variant === 'noti'
                    ? '도착한 알림이 없어요'
                    : '업데이트 된 동네 소식이 없어요'}
            </p>
            <p className="text-caption-medium text-gray-5 text-center">
                다음에 좋은 소식 알려드릴게요!
            </p>
        </div>
    )
}
