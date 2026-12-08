import { EmptyState } from '@/components/shared/EmptyState'

// 내 밥약 빈 상태(19번 V1·V2). 공통 빈 화면 모양(DS-20)
export function MeetingEmptyView({
    title,
    description,
    action
}: {
    title: string
    description?: string
    // 다음 할 일 버튼(DS-7)
    action?: { label: string; to: string }
}) {
    return (
        <EmptyState
            className="py-40"
            title={title}
            description={description}
            action={action}
        />
    )
}
