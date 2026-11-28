import { EmptyViewNotiIcon } from '@/assets/icons'

// 시안 1232:25287(알림)·1232:25503(동네 소식) 빈 상태: 그래픽 + 두 줄 문구
export function EmptyNotiView({ isMatching }: { isMatching: boolean }) {
    return (
        <div
            role="status"
            className="flex h-full flex-col items-center justify-center pb-90">
            <EmptyViewNotiIcon
                aria-hidden
                className="mb-17"
            />
            <span className="text-body1-semibold text-gray-4 mb-6 text-center">
                {isMatching
                    ? '도착한 알림이 없어요'
                    : '업데이트 된 동네 소식이 없어요'}
            </span>
            <span className="text-caption-medium text-gray-4 text-center">
                다음에 좋은 소식 알려드릴게요!
            </span>
        </div>
    )
}
