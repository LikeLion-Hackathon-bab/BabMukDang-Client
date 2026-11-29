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
export type AnnouncementClosedLabel = '기간 만료' | '마감' | '취소됨'
export function announcementClosedLabel(
    announcement: Pick<
        PostResponse,
        'createdAt' | 'expiredAt' | 'status' | 'closeReason'
    >,
    now = Date.now()
): AnnouncementClosedLabel | null {
    // 작성자가 내린 공고는 시각과 관계없이 '취소됨'(E2E-11)
    if (announcement.status === 'CANCELED') return '취소됨'
    // 인원이 다 차서 마감된 공고는 모집 기간이 지나도 '마감'(빈자리 알림을 켤 수 있는 공고)
    if (announcement.status === 'CLOSED' && announcement.closeReason === 'FULL')
        return '마감'
    if (!(announcementTimeLeft(announcement, now) > 0)) return '기간 만료'
    if (announcement.status === 'CLOSED' || announcement.status === 'COMPLETED')
        return '마감'
    return null
}

// 카드 머리의 남은 시간 문구. 닫혔으면 그 이유('기간 만료'/'마감')를 보인다.
export function formatAnnouncementTimeLeft(
    announcement: Pick<
        PostResponse,
        'createdAt' | 'expiredAt' | 'status' | 'closeReason'
    >,
    now = Date.now()
) {
    if (!announcement.createdAt && !announcement.expiredAt) return ''
    const closedLabel = announcementClosedLabel(announcement, now)
    if (closedLabel) return closedLabel
    return `${formatRemaining(announcementTimeLeft(announcement, now))} 후 종료`
}

// 남은 ms → '30분' / '1시간 30분' / '2시간' / '1일 3시간'(피그마 1356:6026 '30분 후 종료').
// 계약상 마감은 새 공고 createdAt+2h, 다시 모집한 공고 min(다시 연 시각+2h, meetingAt)이라 2시간을 넘지 않는다(F36,
// contracts/post-status.md). 일 단위는 잘못된 값(예: 모의 데이터의 2099년 만료)이 '631929시간'처럼 보이지 않게 하는 방어용이다.
// 1분 미만은 '1분'으로 올려 '0분 후 종료'가 나오지 않게 한다.
function formatRemaining(ms: number) {
    const totalMinutes = Math.max(1, Math.ceil(ms / (60 * 1000)))
    const days = Math.floor(totalMinutes / (24 * 60))
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60)
    const minutes = totalMinutes % 60
    if (days > 0) return hours > 0 ? `${days}일 ${hours}시간` : `${days}일`
    if (hours > 0)
        return minutes > 0 ? `${hours}시간 ${minutes}분` : `${hours}시간`
    return `${minutes}분`
}
