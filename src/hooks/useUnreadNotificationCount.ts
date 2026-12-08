import { useQuery } from '@tanstack/react-query'

import { getUnreadNotificationCount } from '@/apis/notification'
import { useAuthStore } from '@/store'
import { pollWhileOnline } from '@/lib/networkStatus'

// 헤더 알림 아이콘의 읽지 않은 알림 수(13번 검증 결함 3, F25).
// 키가 ['notifications', ...] 아래라 읽음·삭제 뒤 invalidateQueries(['notifications'])로 함께 갱신된다.
export const UNREAD_NOTIFICATION_COUNT_KEY = [
    'notifications',
    'unread-count'
] as const

export function useUnreadNotificationCount() {
    const loggedIn = useAuthStore(s => Boolean(s.accessToken))
    const query = useQuery({
        queryKey: UNREAD_NOTIFICATION_COUNT_KEY,
        queryFn: getUnreadNotificationCount,
        enabled: loggedIn,
        // 끊긴 동안은 묻지 않는다(PW-04)
        refetchInterval: pollWhileOnline(30_000),
        refetchOnWindowFocus: true,
        staleTime: 10_000,
        retry: false
    })
    return loggedIn ? (query.data ?? 0) : 0
}
