import { parseServerTime } from '@/lib/serverTime'
import type { PostResponse } from '@/apis/dto'

// 모집 마감까지 남은 ms. expiredAt(contracts/post-status.md)이 있으면 그것을, 없으면(옛 서버) createdAt+2h.
// 예전 코드는 브라우저 시간대 차이를 빼서 서버가 UTC 벽시계를 줄 때만 맞았다(N1, time-format.md: 이제 KST).
export function announcementTimeLeft(
    announcement: Pick<PostResponse, 'createdAt' | 'expiredAt'>,
    now = Date.now()
) {
    const expiresAt = announcement.expiredAt
        ? parseServerTime(announcement.expiredAt).getTime()
        : parseServerTime(announcement.createdAt).getTime() + 2 * 60 * 60 * 1000
    return expiresAt - now
}
