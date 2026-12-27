// 알림 종류(기획 §14.2) → 카드 아이콘과 이동 안내 문구.
// 문구(title/body)는 Spring 이 만든 그대로 보여 주고, Client 는 아이콘과 "어디로 가는지"만 덧붙인다.
// 모르는 type 이 와도 카드는 기본 모양으로 보인다(Spring 이 먼저 배포돼도 깨지지 않게).
export type NotificationIconName =
    | 'matching'
    | 'invite'
    | 'heart'
    | 'comment'
    | 'people'
    | 'time'
    | 'challenge'
    | 'coupon'

const KINDS: Record<string, { icon: NotificationIconName; action: string }> = {
    POST_TAGGED: { icon: 'people', action: '태그 확인하기' },
    POST_LIKED: { icon: 'heart', action: '밥 인증 보기' },
    COMMENT_CREATED: { icon: 'comment', action: '댓글 보기' },
    REPLY_CREATED: { icon: 'comment', action: '답글 보기' },
    ANNOUNCEMENT_JOINED: { icon: 'matching', action: '공고 보기' },
    // E2E-11: 참여한 공고의 시간·장소가 바뀌어 다시 참여해야 함 / 공고가 취소됨
    ANNOUNCEMENT_UPDATED: { icon: 'matching', action: '바뀐 공고 보기' },
    ANNOUNCEMENT_CANCELED: { icon: 'matching', action: '다른 공고 보기' },
    // 참여자 없이 모집 시간이 끝난 내 공고(TimeToEat #506). 서버 주소는 매칭 공고 탭
    ANNOUNCEMENT_EXPIRED: { icon: 'matching', action: '공고 보기' },
    // E2E-12: 빈자리 알림 / 승인제 신청·결과
    SEAT_OPENED: { icon: 'matching', action: '공고 보기' },
    JOIN_REQUESTED: { icon: 'people', action: '신청 확인하기' },
    JOIN_APPROVED: { icon: 'matching', action: '공고 보기' },
    JOIN_REJECTED: { icon: 'matching', action: '다른 공고 보기' },
    MATCHING_COMPLETED: { icon: 'matching', action: '대기실 입장하기' },
    INVITATION_SENT: { icon: 'invite', action: '초대장 보기' },
    INVITATION_ACCEPTED: { icon: 'invite', action: '대기실 입장하기' },
    INVITATION_REJECTED: { icon: 'invite', action: '다른 친구 초대하기' },
    MEETING_COORDINATING: { icon: 'matching', action: '대기실 입장하기' },
    MEETING_CONFIRMED: { icon: 'time', action: '밥약 보기' },
    MEETING_REMINDER: { icon: 'time', action: '밥약 보기' },
    MEETING_CANCELLED: { icon: 'time', action: '내 밥약 보기' },
    MEETING_LEFT: { icon: 'people', action: '밥약 보기' },
    // 대기실에서 친구가 기다림(C-UX12). 주소는 대기실이라 누르면 입장 API 를 먼저 부른다
    WAITING_NUDGE: { icon: 'matching', action: '대기실 입장하기' },
    REFERRAL_ACTIVITY: { icon: 'people', action: '내 밥그릇 보기' },
    CHALLENGE_ACHIEVED: { icon: 'challenge', action: '챌린지 보기' },
    COUPON_ISSUED: { icon: 'coupon', action: '쿠폰 보관함 보기' },
    // 친구 요청(Spring #352): 받으면 /friends/requests, 수락되면 /friend-profile?memberId=
    FRIEND_REQUEST_RECEIVED: { icon: 'people', action: '친구 요청 보기' },
    FRIEND_REQUEST_ACCEPTED: { icon: 'people', action: '친구 프로필 보기' },
    // 운영자가 내 글·댓글을 숨김·복구(E-05). 숨김은 이의 제기 문의로, 복구는 글로 간다
    CONTENT_HIDDEN: { icon: 'comment', action: '이의 제기하기' },
    CONTENT_RESTORED: { icon: 'comment', action: '밥 인증 보기' },
    // 정지 이의 제기를 받아들여 정지가 풀림(C-UX14). 홈으로 간다
    MEMBER_REACTIVATED: { icon: 'people', action: '홈으로 가기' },
    // 운영자가 내 문의에 답함(TimeToEat #826). 내 문의 상세로 간다
    INQUIRY_ANSWERED: { icon: 'comment', action: '답변 보기' }
}

const DEFAULT_KIND = {
    icon: 'matching' as NotificationIconName,
    action: '자세히 보기'
}

// 한 type 이 상황마다 다른 곳으로 가는 알림. 버튼 문구는 실제로 열리는 주소를 보고 고른다.
// MEETING_LEFT: 확정된 밥약에서 빠짐 → 밥약 상세, 마감 뒤 대기실에서 나감 → 대기실,
// 작성자만 남아 다시 모집하거나 대기실이 닫힘 → 공고 탭(TimeToEat N-B5)
const ACTION_BY_URL: Record<string, (url: string) => string | undefined> = {
    MEETING_LEFT: url => {
        if (/^\/(announcement|invitation)\/waiting\//.test(url))
            return '대기실 입장하기'
        if (url.startsWith('/matching')) return '공고 보기'
        return undefined
    }
}

export function notificationKind(type: string, url?: string | null) {
    const kind = KINDS[type] ?? DEFAULT_KIND
    const action = url ? ACTION_BY_URL[type]?.(url) : undefined
    return action ? { ...kind, action } : kind
}

// 서버 주소가 버튼 문구와 다른 곳을 여는 알림을 맞춘다. 이미 저장된 옛 알림도 같이 고쳐진다.
// INVITATION_REJECTED: '다른 친구 초대하기'인데 서버 주소 /matching 은 공고 탭을 연다 → 초대장 탭(C-GP3)
export function notificationTarget(type: string, url: string): string {
    if (type === 'INVITATION_REJECTED' && url === '/matching')
        return '/matching?tab=invitation'
    return url
}

// 서버가 준 url 중 앱 안 경로만 navigate 로 연다. 그 밖(외부 주소·javascript: 등)은 열지 않는다.
// 브라우저는 주소 속 탭·줄바꿈을 지우고 \ 를 / 로 바꾼다. 그래서 '/\t/evil.example' 같은 값이
// '//evil.example' 이 되어 밖으로 나갈 수 있다. 제어 문자와 \ 가 있으면 거절하고,
// 실제로 해석한 주소의 origin 이 앱과 같은지도 확인한다.
const hasUnsafeChar = (url: string) =>
    [...url].some(ch => {
        const code = ch.charCodeAt(0)
        return code <= 0x1f || code === 0x7f || ch === '\\'
    })
const FALLBACK_ORIGIN = 'https://app.invalid'

export function isInternalPath(
    url: string | null | undefined,
    origin: string = typeof window === 'undefined'
        ? FALLBACK_ORIGIN
        : window.location.origin
): url is string {
    if (typeof url !== 'string') return false
    if (!url.startsWith('/') || url.startsWith('//')) return false
    if (hasUnsafeChar(url)) return false
    try {
        return new URL(url, origin).origin === origin
    } catch {
        return false
    }
}

// 동네 소식 링크: 앱 안 경로 또는 http(s) 외부 주소만 링크로 만든다.
export function safeExternalUrl(url: string | null | undefined): string | null {
    if (!url) return null
    try {
        const u = new URL(url)
        return u.protocol === 'https:' || u.protocol === 'http:'
            ? u.toString()
            : null
    } catch {
        return null
    }
}
