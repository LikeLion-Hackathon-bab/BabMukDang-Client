import { EmptyViewIcon } from '@/assets/icons'

// 내 밥약 빈 상태(19번 V1·V2). 그래픽 + 문구, 필요하면 보조 문구.
export function MeetingEmptyView({
    title,
    description
}: {
    title: string
    description?: string
}) {
    return (
        <div
            role="status"
            className="flex w-full flex-col items-center justify-center gap-10 py-40">
            <EmptyViewIcon aria-hidden="true" />
            <span className="text-body1-semibold text-gray-4 text-center break-keep whitespace-pre-line">
                {title}
            </span>
            {description && (
                <span className="text-caption-medium text-gray-5 text-center break-keep">
                    {description}
                </span>
            )}
        </div>
    )
}
