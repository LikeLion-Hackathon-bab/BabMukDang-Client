// Spring 오류 응답의 code(ReferralErrorCode 등)를 화면 문구로 바꾼다.
// 서버 message는 합니다체이고 '추천 코드'라고 쓰므로 화면에 그대로 내지 않는다.
const REFERRAL_ERROR_COPY: Record<string, string> = {
    REFERRAL_CODE_NOT_FOUND: '유효하지 않은 초대 코드예요.',
    REFERRAL_CODE_EXPIRED:
        '기간이 지난 초대 코드예요. 친구에게 새 코드를 받아 주세요.',
    REFERRAL_CODE_ALREADY_USED: '이미 사용된 초대 코드예요.',
    REFERRAL_ALREADY_REDEEMED: '초대 코드는 한 번만 등록할 수 있어요.',
    REFERRAL_UNLINKED_PAIR:
        '이 초대 코드는 쓸 수 없어요. 친구에게 새 코드를 받아 주세요.',
    SELF_REFERRAL_NOT_ALLOWED: '내 초대 코드는 등록할 수 없어요.',
    REQUEST_001: '초대 코드를 다시 확인해 주세요.'
}

const REFERRAL_ERROR_FALLBACK =
    '초대 코드를 등록하지 못했어요. 잠시 후 다시 시도해 주세요.'

export const referralErrorMessage = (status?: number, code?: string) => {
    if (code && REFERRAL_ERROR_COPY[code]) return REFERRAL_ERROR_COPY[code]
    // code가 없는 옛 응답: 404는 코드 없음, 409는 이미 사용된 코드로 본다.
    if (status === 404) return REFERRAL_ERROR_COPY.REFERRAL_CODE_NOT_FOUND
    if (status === 409) return REFERRAL_ERROR_COPY.REFERRAL_CODE_ALREADY_USED
    if (status === 400) return REFERRAL_ERROR_COPY.REQUEST_001
    return REFERRAL_ERROR_FALLBACK
}

// 초대 링크로 가입한 뒤 자동 등록이 실패했을 때의 가입 완료 안내(E-03). 가입은 이미 끝났으니 다음 할 일을 알려 준다.
// 초대 코드는 한 명만 쓸 수 있어서, 같은 링크를 받은 두 번째 친구부터 여기에 온다.
export const USED_INVITE_LINK_COPY =
    '이미 사용된 초대 링크예요. 가입은 그대로 됐어요. 친구에게 새 링크를 받아 열면 친구로 바로 연결돼요.'

// 서버가 코드를 보고 거절했는지(4xx). 망 오류·서버 오류(5xx)면 받아 둔 링크 코드를 지우지 않고 다음에 다시 등록해 본다
export const isDefinitiveReferralError = (e: unknown) => {
    const status = (e as { response?: { status?: number } } | null)?.response
        ?.status
    return typeof status === 'number' && status >= 400 && status < 500
}

export const signupReferralErrorMessage = (status?: number, code?: string) =>
    code === 'REFERRAL_CODE_ALREADY_USED' || (!code && status === 409)
        ? USED_INVITE_LINK_COPY
        : referralErrorMessage(status, code)
