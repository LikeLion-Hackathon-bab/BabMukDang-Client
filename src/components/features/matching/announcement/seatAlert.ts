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

// 빈자리 알림을 켜는 곳은 꽉 차서 대기실이 꾸려진 공고다. 그 방에서 한 명만 빠지면 남은 사람끼리 정하고 다시 모집하지 않는다.
// 알림은 참여자가 모두 나가 다시 모집할 때만 오므로 그대로 적는다(FX-02, 서버 RoomLeaveService·SeatAlertRecorder)
export const SEAT_ALERT_HINT =
    '모집이 끝난 공고예요. 참여한 사람이 모두 나가 다시 모집하면 알려 드려요.'
export const SEAT_ALERT_ON = '다시 모집하면 알려 드릴게요.'

// 빈자리 알림 토글을 보여 줄지: 남의 공고, 아직 참여·신청 안 함, 인원이 다 차서 마감(FULL).
// 자리가 남은 공고는 바로 참여하면 되므로 빈자리 알림을 보이지 않는다(B-10).
export function canToggleSeatAlert({
    announcement,
    myId,
    state
}: {
    announcement: PostResponse
    myId: string | null
    state: JoinState
}): boolean {
    if (myId && String(announcement.author.authorId) === String(myId))
        return false
    // 인원이 다 차서 마감된 공고만 켤 수 있다(참여자가 나가면 다시 모집하고 알린다)
    return isFullPost(announcement) && state === 'none'
}

// 이 참여로 마지막 자리가 찼는지(참여 전 목록 기준). 작성자는 participants 에 들지 않는다(서버 Participation.isFull)
export function fillsLastSeat(
    announcement: Pick<PostResponse, 'participants' | 'targetCount'>
): boolean {
    return announcement.participants.length + 1 >= announcement.targetCount
}

export type JoinCompleteAction = 'enter-room' | 'enable-push' | 'close' | 'wait'

// 참여 완료 대화상자 문구와 주 버튼(B-09).
// - 마지막 자리로 보여 서버 공고로 마감을 확인하는 동안은 입장 버튼을 막아 둔다(checking)
// - 마지막 자리를 채워 모집이 끝났으면 대기실로 바로 들어가게 한다(알림함 대기실 입장과 같은 경로)
// - 아니면 푸시 권한을 아직 묻지 않았을 때만 '푸시 알림 켜기'. 이미 허용·거부했거나 푸시를 못 쓰면 '확인'(닫기)
export function joinCompleteContent({
    outcome,
    full,
    checking = false,
    canAskPush
}: {
    outcome: 'joined' | 'pending'
    full: boolean
    checking?: boolean
    canAskPush: boolean
}): {
    title: string
    description: string
    acceptText: string
    action: JoinCompleteAction
} {
    if (outcome === 'joined' && full && checking)
        return {
            title: '참여했어요!',
            description: '모집이 끝났는지 확인하고 있어요.',
            acceptText: '대기실 확인 중…',
            action: 'wait'
        }
    if (outcome === 'joined' && full)
        return {
            title: '모집 완료!',
            description: '대기실에서 약속을 정해요.',
            acceptText: '대기실 입장하기',
            action: 'enter-room'
        }
    const push = canAskPush
        ? { acceptText: '푸시 알림 켜기', action: 'enable-push' as const }
        : { acceptText: '확인', action: 'close' as const }
    return outcome === 'pending'
        ? {
              title: '신청했어요!',
              description: '작성자가 승인하면 알림을 보내드릴게요.',
              ...push
          }
        : {
              title: '참여했어요!',
              description: '최종 매칭이 완료되면 알림을 보내드릴게요.',
              ...push
          }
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

// 신청 알림(?requests=)으로 들어왔는데 모집 중인 내 공고가 아닐 때(V-05). 지난 알림을 눌러도 무엇이 끝났는지 알게 한다.
// 아직 모집 중이면(목록이 늦게 바뀐 경우) 알리지 않는다
export function endedRequestsNotice(
    post: PostResponse | undefined | null
): string | null {
    if (!post) return '공고를 찾을 수 없어요. 삭제됐을 수 있어요.'
    if (post.status === 'OPEN') return null
    return post.status === 'CANCELED'
        ? '취소한 공고라 신청을 더 받을 수 없어요.'
        : '모집이 끝난 공고라 신청을 더 받을 수 없어요.'
}

// /matching?tab=announcement&post=<id>&requests=<id> 에서 공고 id를 읽는다. 잘못된 값은 null
export function postIdParam(value: string | null): number | null {
    if (!value || !/^\d{1,18}$/.test(value)) return null
    const n = Number(value)
    return Number.isSafeInteger(n) && n > 0 ? n : null
}
