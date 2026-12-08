// 대기실 소켓 이벤트의 reason을 화면 문구(해요체)로 바꾼다(CE-05).
// Socket 이 보내는 message 는 표에 없는 reason 일 때만 쓴다. 문구는 Client 한 곳에서 관리한다.
// 시안(1878:5539, 화면 2013:8209·8293·8388)에 있는 문구는 시안 그대로 쓴다.
// 시안의 줄바꿈은 띄어쓰기로 둔다. 시안에 없는 문구만 해요체로 맞춘다.

const STAGE_RETRY_COPY: Record<string, string> = {
    tie: '동점이네요. 채팅을 통해 의견 조율을 해보세요! 대화 후에 다시 한 번 투표해주세요',
    'no-votes': '아직 아무도 고르지 않았어요. 하나 이상 골라 주세요.',
    'no-candidates': '아직 장소 후보가 없어요. 장소를 하나 이상 넣어 주세요.',
    // 시안에는 시간대 문구만 있다. 날짜도 같은 꼴로 쓴다
    'no-common-date':
        '모두가 가능한 날짜가 없어요. 날짜를 다시 정할게요 다시 체크해주세요!',
    // Socket 은 이 reason 으로 두 경우를 보낸다: 고른 시간이 겹치지 않음, 정한 날짜에 남은 시간이 없음
    // (오늘 늦은 밤 등. Socket stage-outcome NO_TIME_LEFT_MESSAGE). 둘 다 맞는 문장으로 쓴다(CQ-13)
    'no-common-time':
        '정한 날짜에 모두 되는 시간대가 없거나 남은 시간이 없어요. 날짜를 다시 정할게요 다시 체크해주세요!',
    // Socket 이 남은 시간이 없는 경우를 따로 알려 주면(no-time-left) 그 뜻만 말한다
    'no-time-left':
        '정한 날짜에는 이제 고를 수 있는 시간이 없어요. 날짜를 다시 정할게요 다시 체크해주세요!'
}

// 메뉴 한 사람 상한(Socket menu-limit). 메뉴판 화면이 서버에 보내기 전에도 같은 문구를 쓴다
export const MENU_PICK_LIMIT = 3
export const MENU_LIMIT_COPY = `메뉴는 ${MENU_PICK_LIMIT}개까지 고를 수 있어요.`

const ACTION_REJECTED_COPY: Record<string, string> = {
    locked: '모두 준비해서 지금은 바꿀 수 없어요.',
    'menu-limit': MENU_LIMIT_COPY,
    'search-failed': '식당을 찾지 못했어요. 다시 검색해 주세요.',
    'server-error': '요청을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

const ROOM_DISSOLVED_COPY: Record<string, string> = {
    'participant-left': '함께하던 친구가 나가서 대기실이 닫혔어요.',
    // 작성자가 공고를 취소함(E2E-11, Socket #101)
    'announcement-canceled': '작성자가 공고를 취소해서 대기실이 닫혔어요.',
    'closed-by-server': '이 대기실은 더 이상 진행할 수 없어요.'
}

const SAVE_FAILED_COPY: Record<string, string> = {
    timeout: '저장 응답이 늦어요. 잠시 후 다시 준비해 주세요.',
    server: '밥약을 저장하지 못했어요. 잠시 후 다시 준비해 주세요.',
    incomplete:
        '아직 정해지지 않은 항목이 있어요. 확인하고 다시 준비해 주세요.',
    rejected: '지금은 밥약을 저장할 수 없어요. 잠시 후 다시 시도해 주세요.'
}

// 고르기·투표 이벤트(Client 가 보내는 이름)
const PICK_EVENTS = new Set([
    'pick-dates',
    'pick-times',
    'vote-location',
    'add-location-candidate',
    'pick-menu',
    'exclude-menu',
    'pick-restaurant'
])

type Payload = { reason?: unknown; message?: unknown } | null | undefined

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
const pick = (table: Record<string, string>, data: Payload) =>
    (typeof data?.reason === 'string' && table[data.reason]) ||
    text(data?.message)

// 동점 다시 투표 안내. 토스트는 아래 목록 이름을 가려서 타이머 아래 줄(배너)로 보인다(C-RM2)
export const TIE_BANNER_COPY =
    '동점이에요! 채팅으로 이야기 나눈 뒤 다시 골라 주세요.'
// 한 번 다시 골라도 못 정하면 서버가 자동으로 정한다(Socket #187). 다시 고르기 안내에 덧붙인다
export const AUTO_DECIDE_HINT = '이번에도 정해지지 않으면 자동으로 정해요.'
type StagePayload =
    | (NonNullable<Payload> & {
          autoDecideNext?: unknown
          decidedBy?: unknown
          decidedStage?: unknown
      })
    | null
    | undefined
const withHint = (copy: string | null, data: StagePayload) =>
    copy && data?.autoDecideNext === true ? `${copy} ${AUTO_DECIDE_HINT}` : copy

// 자동으로 정했을 때 다음 단계 동안 보일 안내. 서버 문구에 정한 값이 들어 있어 그것을 먼저 쓴다
const DECIDED_COPY: Record<string, string> = {
    'tie-random': '동점이라 동점 후보 중 하나로 정했어요.',
    'no-vote-default': '아무도 고르지 않아서 기본값으로 정했어요.',
    'most-available': '모두 되는 때가 없어서 가장 많이 되는 때로 정했어요.'
}
// 정한 단계(decidedStage)마다 맞는 문구. 식당은 마지막 단계 마감 뒤 준비한 사람 기준으로 정한다(Socket #197)
const DECIDED_STAGE_COPY: Record<string, Record<string, string>> = {
    restaurant: {
        'most-available': '시간이 지나 준비한 사람 기준으로 식당을 정했어요.',
        'tie-random': '시간이 지나 동점 식당 중 하나로 정했어요.'
    },
    'location-vote': { 'most-available': '가장 많이 고른 장소로 정했어요.' },
    menu: { 'most-available': '가장 많이 고른 메뉴로 정했어요.' }
}
// 표에 없는 새 decidedBy 라도 왜 정해졌는지는 알린다
export const DECIDED_FALLBACK_COPY = '정해지지 않아서 자동으로 정했어요.'
export const stageDecidedBanner = (data: StagePayload): string | null => {
    if (typeof data?.decidedBy !== 'string') return null
    const byStage =
        typeof data.decidedStage === 'string'
            ? DECIDED_STAGE_COPY[data.decidedStage]?.[data.decidedBy]
            : undefined
    return (
        text(data.message) ||
        byStage ||
        DECIDED_COPY[data.decidedBy] ||
        DECIDED_FALLBACK_COPY
    )
}

export const stageBannerOf = (data: StagePayload): string | null =>
    data?.reason === 'tie'
        ? withHint(TIE_BANNER_COPY, data)
        : stageDecidedBanner(data)

// stage-changed: 다시 고르기(reason)일 때만 안내. 보통 전환은 null.
// 자동 결정 예고는 Client 문구에만 덧붙인다. 표에 없는 reason 이라 서버 문구를 쓸 때는 그대로 둔다
export const stageRetryNotice = (data: StagePayload): string | null => {
    if (typeof data?.decidedBy === 'string') return null
    const copy =
        typeof data?.reason === 'string' ? STAGE_RETRY_COPY[data.reason] : ''
    return copy ? withHint(copy, data) : text(data?.message)
}

// action-rejected. 식당 검색 실패는 식당 화면이 안내와 '다시 검색하기'를 보여 주므로
// 그 단계에서는 토스트를 띄우지 않는다(CE-06). 소켓 처리 오류는 채팅이면 채팅 문구.
export const actionRejectedNotice = (
    data: (Payload & { event?: unknown; stage?: unknown }) | undefined,
    currentStage?: string
): string | null => {
    // Socket 은 search-failed 를 식당 단계에서만, stage:'restaurant'와 함께 보낸다.
    // 화면 단계(currentStage)는 렌더 뒤에 바뀌므로 이벤트의 stage 로 본다
    if (
        data?.reason === 'search-failed' &&
        (data.stage === 'restaurant' || currentStage === 'restaurant')
    )
        return null
    if (data?.reason === 'server-error') {
        if (data.event === 'chat-message')
            return '메시지를 보내지 못했어요. 다시 보내 주세요.'
        // 고르기·투표가 실패했으면 다시 고르면 된다
        if (typeof data.event === 'string' && PICK_EVENTS.has(data.event))
            return '선택을 반영하지 못했어요. 다시 골라 주세요.'
    }
    // 잘못된 값(invalid)은 Socket 이 칸마다 다른 이유를 보낸다. 그 문장을 쓴다.
    if (data?.reason === 'invalid')
        return (
            text(data.message) ||
            '입력한 내용이 올바르지 않아요. 다시 확인해 주세요.'
        )
    return pick(ACTION_REJECTED_COPY, data)
}

export const roomDissolvedNotice = (data: Payload): string =>
    pick(ROOM_DISSOLVED_COPY, data) || '대기실이 닫혔어요.'

export const meetingSaveFailedNotice = (
    data: (Payload & { retryable?: unknown }) | undefined
): string =>
    pick(SAVE_FAILED_COPY, data) ||
    (data?.retryable === false
        ? SAVE_FAILED_COPY.rejected
        : '밥약을 저장하지 못했어요. 식당을 확인하고 다시 준비해 주세요.')

// connect_error: 다시 연결해도 안 되는 거절(대기실 멤버 아님, 방 없음, 잘못된 토큰)인지(CE-29).
// Socket 미들웨어 문장: 'Forbidden: not a room member', 'No room found for this user',
// 'Unauthorized: invalid token' / 'token missing'. 토큰 만료는 갱신 뒤 다시 붙으므로 제외한다.
export const isDeniedConnectError = (
    message: string | undefined,
    tokenExpiring: boolean
): boolean => {
    const m = message ?? ''
    if (/not a room member|no room found/i.test(m)) return true
    return /^unauthorized/i.test(m) && !tokenExpiring
}

// 채팅 이벤트로 온 값이 채팅 메시지인지(CE-07). 옛 Socket 은 오류를 {ok:false} 로 같은 이벤트에 보냈다.
export const isChatPayload = (
    v: unknown
): v is { user: { userId: unknown } } => {
    if (!v || typeof v !== 'object') return false
    const o = v as { ok?: unknown; user?: { userId?: unknown } | null }
    return o.ok !== false && Boolean(o.user) && o.user?.userId !== undefined
}
