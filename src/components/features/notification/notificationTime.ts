import { formatRelativeTime } from '@/lib/serverTime'

// 알림 시각도 글·댓글과 같은 상대 시각 규칙(@/lib/serverTime formatRelativeTime)을 쓴다.
export function formatNotificationTime(createdAt: string, now = new Date()) {
    return formatRelativeTime(createdAt, now)
}
