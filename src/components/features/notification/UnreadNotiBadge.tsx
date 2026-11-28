// 알림 아이콘에 겹쳐 보이는 읽지 않은 알림 수. 부모는 relative 여야 한다.
// 스크린리더는 링크 이름(unreadNotiLabel)으로 수를 듣고, 점은 aria-hidden.
export function UnreadNotiBadge({ count }: { count: number }) {
    if (count <= 0) return null
    return (
        <span
            aria-hidden="true"
            className="bg-primary-main text-caption-medium absolute -top-4 -right-6 flex h-16 min-w-16 items-center justify-center rounded-full px-4 leading-none text-white">
            {count > 99 ? '99+' : count}
        </span>
    )
}

export function unreadNotiLabel(count: number) {
    return count > 0 ? `알림, 읽지 않은 알림 ${count}개` : '알림'
}
