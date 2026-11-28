// 알림 종류(계약 qa-cloud/contracts/notification-types.md, 기획 §14.2) → 카드 아이콘과 이동 안내 문구.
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
    POST_TAGGED: { icon: 'people', action: '게시글 보기' },
    POST_LIKED: { icon: 'heart', action: '게시글 보기' },
    COMMENT_CREATED: { icon: 'comment', action: '댓글 보기' },
    REPLY_CREATED: { icon: 'comment', action: '답글 보기' },
    ANNOUNCEMENT_JOINED: { icon: 'matching', action: '공고 보기' },
    MATCHING_COMPLETED: { icon: 'matching', action: '대기실 입장하기' },
    INVITATION_SENT: { icon: 'invite', action: '초대장 보기' },
    INVITATION_ACCEPTED: { icon: 'invite', action: '대기실 입장하기' },
    INVITATION_REJECTED: { icon: 'invite', action: '다른 친구 초대하기' },
    MEETING_COORDINATING: { icon: 'matching', action: '대기실 입장하기' },
    MEETING_CONFIRMED: { icon: 'time', action: '약속 보기' },
    MEETING_REMINDER: { icon: 'time', action: '약속 보기' },
    REFERRAL_ACTIVITY: { icon: 'people', action: '내 밥그릇 보기' },
    CHALLENGE_ACHIEVED: { icon: 'challenge', action: '챌린지 보기' },
    COUPON_ISSUED: { icon: 'coupon', action: '쿠폰함 보기' }
}

const DEFAULT_KIND = {
    icon: 'matching' as NotificationIconName,
    action: '자세히 보기'
}

export function notificationKind(type: string) {
    return KINDS[type] ?? DEFAULT_KIND
}

// 서버가 준 url 중 앱 안 경로만 navigate 로 연다. 그 밖(외부 주소·javascript: 등)은 열지 않는다.
export function isInternalPath(url: string | null | undefined): url is string {
    return (
        typeof url === 'string' &&
        url.startsWith('/') &&
        !url.startsWith('//') &&
        !url.startsWith('/\\')
    )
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
