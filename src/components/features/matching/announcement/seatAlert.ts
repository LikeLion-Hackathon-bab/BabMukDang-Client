import type { JoinResult, PostResponse } from '@/apis/dto'
import { apiErrorOf } from '@/lib/serverCopy'

// E2E-12 빈자리 알림·승인제 참여의 화면 규칙. 서버 약속은 qa-cloud/p1-features/seat-alert/API.md.

export type JoinState = 'joined' | 'pending' | 'rejected' | 'none'

// 서버가 준 값으로 지금 내 참여 상태를 정한다. joined 는 호출하는 쪽이 계산해 넘긴다(joinedByMe).
export function joinStateOf(
    announcement: PostResponse,
    joined: boolean
): JoinState {
    if (joined) return 'joined'
    if (announcement.myRequest === 'PENDING') return 'pending'
    if (announcement.myRequest === 'REJECTED') return 'rejected'
    return 'none'
}

// 참여 응답이 '신청만 됨'인지. 옛 서버는 data 가 없으니 참여로 본다
export function isPendingResult(
    result: { data?: JoinResult | null } | undefined | null
): boolean {
    return result?.data?.status === 'PENDING'
}

// 참여 버튼 글자. closedLabel 은 모집이 끝났을 때 보이는 말(없으면 null)
export function joinButtonLabel({
    state,
    approvalRequired,
    closedLabel,
    pending
}: {
    state: JoinState
    approvalRequired: boolean
    closedLabel: string | null
    pending: boolean
}): string {
    if (state === 'joined') return '참여 완료'
    if (state === 'rejected') return '신청이 거절됐어요'
    if (state === 'pending') return closedLabel ?? '승인 대기 중'
    if (closedLabel) return closedLabel
    if (pending) return approvalRequired ? '신청하는 중…' : '참여하는 중…'
    return approvalRequired ? '참여 신청' : '참여하기'
}

// 인원이 다 차서 마감된 공고(약속 확정 전). 목록은 이런 공고만 마감으로 준다(GET /posts?includeFull=true)
export function isFullPost(
    announcement: Pick<PostResponse, 'status' | 'closeReason'>
): boolean {
    return (
        announcement.status === 'CLOSED' && announcement.closeReason === 'FULL'
    )
}

// 빈자리 알림 토글을 보여 줄지: 남의 공고, 아직 참여·신청 안 함, 모집 중.
export function canToggleSeatAlert({
    announcement,
    myId,
    state,
    closed
}: {
    announcement: PostResponse
    myId: string | null
    state: JoinState
    closed: boolean
}): boolean {
    if (myId && String(announcement.author.authorId) === String(myId))
        return false
    // 인원이 다 차서 마감된 공고도 켤 수 있다(참여자가 모두 나가면 다시 모집한다)
    if (isFullPost(announcement)) return state === 'none'
    if (closed) return false
    if (announcement.status && announcement.status !== 'OPEN') return false
    return state === 'none'
}

// 토글 요청이 실패했을 때 최종 상태. 켜기에서 '이미 구독' 409 는 켜진 것으로 본다.
// 끄기는 서버가 없어도 204 라 실패면 원래(켜짐)로 되돌린다.
export function seatAlertAfterError(error: unknown, wantOn: boolean): boolean {
    const { status, message } = apiErrorOf(error)
    if (wantOn && status === 409 && message?.includes('이미 알림을 구독'))
        return true
    return !wantOn
}

// 알림에서 들어온 공고가 목록에 없을 때(모집이 끝남) 안내 문구
export function endedPostNotice(post: PostResponse | undefined | null): string {
    if (!post) return '공고를 찾을 수 없어요. 삭제됐을 수 있어요.'
    const base =
        post.status === 'CANCELED'
            ? '작성자가 취소한 공고예요.'
            : '모집이 끝난 공고예요.'
    return post.subscribedByMe && post.subscriptionEnded
        ? `${base} 빈자리 알림도 끝났어요.`
        : base
}

// /matching?tab=announcement&post=<id>&requests=<id> 에서 공고 id를 읽는다. 잘못된 값은 null
export function postIdParam(value: string | null): number | null {
    if (!value || !/^\d{1,18}$/.test(value)) return null
    const n = Number(value)
    return Number.isSafeInteger(n) && n > 0 ? n : null
}
