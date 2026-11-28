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

// N8(TimeToEat#130): Spring은 EXPIRED 상태를 두지 않으므로(post-status.md) Client가 구분한다.
// - 모집 마감 시각(expiredAt, 없으면 createdAt+2h)이 지났으면 '기간 만료'
// - 시각은 남았는데 CLOSED(작성자 수동 마감·인원 충족)면 '마감'
// - 그 밖에는 모집 중(null)
// 목록 응답에는 status가 없을 수 있다. 그때는 시각만 본다.
export type AnnouncementClosedLabel = '기간 만료' | '마감'
export function announcementClosedLabel(
    announcement: Pick<PostResponse, 'createdAt' | 'expiredAt' | 'status'>,
    now = Date.now()
): AnnouncementClosedLabel | null {
    if (!(announcementTimeLeft(announcement, now) > 0)) return '기간 만료'
    if (announcement.status === 'CLOSED' || announcement.status === 'COMPLETED')
        return '마감'
    return null
}

// 카드 머리의 남은 시간 문구. 닫혔으면 그 이유('기간 만료'/'마감')를 보인다.
export function formatAnnouncementTimeLeft(
    announcement: Pick<PostResponse, 'createdAt' | 'expiredAt' | 'status'>,
    now = Date.now()
) {
    if (!announcement.createdAt && !announcement.expiredAt) return ''
    const closedLabel = announcementClosedLabel(announcement, now)
    if (closedLabel) return closedLabel
    const timeLeft = announcementTimeLeft(announcement, now)
    const hours = Math.floor(timeLeft / (1000 * 60 * 60))
    const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60))
    return `${hours}시간 ${minutes}분 후 종료`
}
