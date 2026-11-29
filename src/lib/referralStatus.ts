import { kstParts, parseServerTime } from '@/lib/serverTime'

type Status = 'PENDING' | 'QUALIFIED' | 'REWARDED' | 'EXPIRED' | 'INELIGIBLE'

// '2026-12-29T10:00:00' → '12월 29일'(한국 날짜)
export const kstMonthDay = (value: string | null | undefined) => {
    if (!value) return ''
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return ''
    const { month, day } = kstParts(date)
    return `${month}월 ${day}일`
}

// 내 코드로 가입한 친구 한 줄의 상태 문구.
// limitReached: 초대 보상 한도를 다 썼는지. 예전 규칙(가입한 사람만 쿠폰)으로 끝난 건도
// 초대한 사람 쿠폰이 없으므로, 한도 문구는 정말 한도를 다 썼을 때만 붙인다.
export function inviteeStatusLabel(
    item: {
        status: Status | null
        qualifyDeadline: string | null
        inviterRewarded: boolean
    },
    limitReached = false
): string {
    switch (item.status) {
        case 'PENDING': {
            const by = kstMonthDay(item.qualifyDeadline)
            return by
                ? `첫 밥 인증 기다리는 중 · ${by}까지`
                : '첫 밥 인증 기다리는 중'
        }
        case 'QUALIFIED':
            return '쿠폰 준비 중'
        case 'REWARDED':
            if (item.inviterRewarded) return '쿠폰 받음'
            return limitReached
                ? '친구만 쿠폰 받음 · 초대 보상 한도를 다 썼어요'
                : '친구가 쿠폰 받음'
        case 'EXPIRED':
            return '기간이 지나 보상 없음'
        case 'INELIGIBLE':
            return '친구가 됐어요 · 보상 대상 아님'
        default:
            return '친구가 됐어요'
    }
}

// 내가 받은 초대(가입한 사람 쪽)의 안내 문구
export function invitedStatusLabel(item: {
    inviterName: string
    status: Status | null
    qualifyDeadline: string | null
}): string {
    switch (item.status) {
        case 'PENDING': {
            const by = kstMonthDay(item.qualifyDeadline)
            return `${item.inviterName}님의 초대로 가입했어요. ${by ? `${by}까지 ` : ''}첫 밥 인증을 하면 두 분 모두 쿠폰을 받아요.`
        }
        case 'QUALIFIED':
            return '첫 밥 인증을 했어요. 쿠폰을 준비하고 있어요.'
        case 'REWARDED':
            return '초대 보상 쿠폰을 받았어요. 쿠폰 보관함에서 확인해 보세요.'
        case 'EXPIRED':
            return '첫 밥 인증 기간이 지나 초대 보상은 없어요.'
        // 가입 7일이 지났거나, 서로 등록했거나, 같은 카카오 계정으로 이미 등록한 적이 있을 때
        case 'INELIGIBLE':
            return `${item.inviterName}님과 친구가 됐어요. 초대 보상은 새로 가입한 분이 처음 등록할 때만 드려요.`
        default:
            return `${item.inviterName}님의 초대로 친구가 됐어요.`
    }
}

// 코드 등록 성공 안내. 쿠폰은 첫 밥 인증 뒤에 나오고(등록만으로는 없음),
// 보상 대상이 아닌 등록(가입 7일 지남·서로 등록·다시 가입)은 친구만 맺어진다.
export const REDEEM_SUCCESS_MESSAGE =
    '초대 코드를 등록했어요. 첫 밥 인증을 하면 쿠폰을 받아요.'
export const REDEEM_INELIGIBLE_MESSAGE =
    '초대 코드를 등록해서 친구가 됐어요. 초대 보상은 새로 가입한 분이 처음 등록할 때만 드려요.'
export const REDEEM_NEUTRAL_MESSAGE = '초대 코드를 등록했어요.'

export const redeemMessageFor = (status: string | null | undefined) => {
    if (status === 'INELIGIBLE') return REDEEM_INELIGIBLE_MESSAGE
    if (status === 'PENDING' || status === 'QUALIFIED')
        return REDEEM_SUCCESS_MESSAGE
    return REDEEM_NEUTRAL_MESSAGE // 현황 조회 실패, 옛 서버
}
