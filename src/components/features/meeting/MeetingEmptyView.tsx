import { Link } from 'react-router-dom'
import { EmptyViewIcon } from '@/assets/icons'

// 내 밥약 빈 상태(19번 V1·V2). 그래픽 + 문구, 필요하면 보조 문구.
export function MeetingEmptyView({
    title,
    description,
    action
}: {
    title: string
    description?: string
    // 다음 할 일 버튼(DS-7). 쿠폰 보관함 빈 화면과 같은 모양
    action?: { label: string; to: string }
}) {
    return (
        <div
            role="status"
            className="flex w-full flex-col items-center justify-center gap-10 py-40">
            <EmptyViewIcon aria-hidden="true" />
            <span className="text-body1-semibold text-gray-8 text-center break-keep whitespace-pre-line">
                {title}
            </span>
            {description && (
                <span className="text-caption-medium text-gray-5 text-center break-keep">
                    {description}
                </span>
            )}
            {action && (
                <Link
                    to={action.to}
                    className="bg-gray-7 text-body1-semibold mt-20 flex w-280 items-center justify-center rounded-full py-12 text-white">
                    {action.label}
                </Link>
            )}
        </div>
    )
}
