import { apiErrorOf } from './serverCopy'

// 친구 요청·검색 실패를 화면 문구(해요체)로. code 를 먼저 보고, 없으면 상태 코드로 나눈다.
// 차단 여부는 드러내지 않는다(서버도 차단 관계를 '없는 회원' 404로 준다).
export type FriendAction = 'send' | 'accept' | 'decline' | 'cancel'

const FAIL: Record<FriendAction, string> = {
    send: '친구 요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.',
    accept: '친구 요청을 수락하지 못했어요. 잠시 후 다시 시도해 주세요.',
    decline: '친구 요청을 거절하지 못했어요. 잠시 후 다시 시도해 주세요.',
    cancel: '친구 요청을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
}

export const REVERSE_PENDING_NOTICE =
    '상대가 먼저 친구 요청을 보냈어요. 수락하면 바로 친구가 돼요.'

const CODE_COPY: Record<string, string> = {
    FRIEND_REQUEST_INVALID_TARGET: '친구 요청을 보낼 수 없는 회원이에요.',
    FRIEND_MEMBER_NOT_FOUND: '찾을 수 없는 회원이에요.',
    FRIEND_ALREADY_FRIEND: '이미 친구예요.',
    FRIEND_REQUEST_REVERSE_PENDING: REVERSE_PENDING_NOTICE,
    // 상대가 거절했다는 사실은 알리지 않는다
    FRIEND_REQUEST_COOLDOWN:
        '지금은 이 회원에게 친구 요청을 보낼 수 없어요. 나중에 다시 시도해 주세요.',
    FRIEND_LIMIT:
        '친구는 30명까지 맺을 수 있어요. 내 친구나 상대 친구가 이미 30명이에요.',
    FRIEND_REQUEST_TOO_MANY:
        '친구 요청을 더 보낼 수 없어요. 대기 중인 요청은 30개, 하루에는 50개까지 보낼 수 있어요. 보낸 요청을 정리하거나 내일 다시 시도해 주세요.',
    FRIEND_REQUEST_NOT_FOUND: '이미 없어진 친구 요청이에요.',
    FRIEND_REQUEST_CLOSED: '이미 처리된 친구 요청이에요.',
    MEMBER_SEARCH_QUERY_INVALID: '닉네임을 2~20자로 입력해 주세요.',
    MEMBER_SEARCH_TOO_FAST:
        '검색을 너무 자주 했어요. 잠시 후에, 하루 한도를 넘었다면 내일 다시 시도해 주세요.'
}

export function friendErrorMessage(
    error: unknown,
    action: FriendAction
): string {
    const { status, code } = apiErrorOf(error)
    if (code && CODE_COPY[code]) return CODE_COPY[code]
    if (status === 404)
        return action === 'send'
            ? CODE_COPY.FRIEND_MEMBER_NOT_FOUND
            : CODE_COPY.FRIEND_REQUEST_NOT_FOUND
    if (status === 409 && action !== 'send')
        return CODE_COPY.FRIEND_REQUEST_CLOSED
    return FAIL[action]
}

/** 409 REVERSE_PENDING: 상대가 먼저 보낸 요청이 있어 관계를 다시 불러와 수락 버튼을 보인다 */
export function isReversePending(error: unknown): boolean {
    return apiErrorOf(error).code === 'FRIEND_REQUEST_REVERSE_PENDING'
}

export function searchErrorMessage(error: unknown): string {
    const { code, status } = apiErrorOf(error)
    if (code === 'MEMBER_SEARCH_TOO_FAST' || status === 429)
        return CODE_COPY.MEMBER_SEARCH_TOO_FAST
    if (code === 'MEMBER_SEARCH_QUERY_INVALID' || status === 400)
        return CODE_COPY.MEMBER_SEARCH_QUERY_INVALID
    return '검색하지 못했어요.'
}

/** '함께 아는 친구 N명'. 0명이면 빈 문자열(줄을 그리지 않는다) */
export function mutualFriendText(count: number | null | undefined): string {
    return count && count > 0 ? `함께 아는 친구 ${count}명` : ''
}
