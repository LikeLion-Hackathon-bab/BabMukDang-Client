import { EmptyViewNotiIcon } from '@/assets/icons'

// 시안 1232:25287 알림 빈 상태: 알람 그래픽 + "도착한 알림이 없어요 / 다음에 좋은 소식 알려드릴게요!"
export function NotiEmptyState() {
    return (
        <div
            role="status"
            className="flex flex-1 flex-col items-center justify-center pb-90">
            <EmptyViewNotiIcon
                aria-hidden
                className="mb-17"
            />
            <p className="text-body1-semibold text-gray-5 mb-6 text-center">
                도착한 알림이 없어요
            </p>
            <p className="text-caption-medium text-gray-5 text-center">
                다음에 좋은 소식 알려드릴게요!
            </p>
        </div>
    )
}
