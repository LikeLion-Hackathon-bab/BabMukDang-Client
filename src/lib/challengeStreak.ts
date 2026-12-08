// 주간 챌린지 연속 일수(E-16). 서버 보상은 '오늘까지 7일 연속'(ChallengeQueryService.streak ≥ 7)이다.
// 최근 7일 중 올린 날 수(week.completed)만 보이면 하루 빠진 뒤 6/7 에 멈춰도 이유를 알 수 없어서,
// 화면은 days(오래된 날 → 오늘)로 연속 일수를 센다. 오늘 아직 안 올렸으면 어제까지 이어진 일수가 살아 있다.
export interface ChallengeStreak {
    /** 이어지고 있는 연속 일수(0~7). 7일 창 밖은 모르므로 7에서 멈춘다. */
    streak: number
    /** 오늘 인증했는지 */
    postedToday: boolean
}

export function challengeStreak(days: boolean[] | undefined): ChallengeStreak {
    const list = days ?? []
    const postedToday = list.length > 0 && list[list.length - 1] === true
    let i = postedToday ? list.length - 1 : list.length - 2
    let streak = 0
    while (i >= 0 && list[i] === true && streak < 7) {
        streak++
        i--
    }
    return { streak, postedToday }
}

export const CHALLENGE_RULE =
    '하루 한 번 밥 인증을 7일 연속 하면 쿠폰을 받아요. 하루라도 빠지면 1일째부터 다시 세요.'
export const CHALLENGE_PROOF_RULE =
    '사진에서 음식이 보이거나 메뉴를 고른 글만 인증으로 쳐요.'

/** 지금 상태 한 줄. claimed 는 이번 주기 쿠폰을 받았는지. */
export function challengeStatusLine(
    { streak, postedToday }: ChallengeStreak,
    claimed: boolean
): string {
    if (streak >= 7)
        return claimed
            ? '쿠폰을 받았어요. 다음 쿠폰은 받은 날부터 7일이 지나면 다시 받을 수 있어요.'
            : '7일 연속 인증을 채웠어요! 쿠폰을 받아 가세요.'
    if (postedToday) return `연속 ${streak}일째 인증했어요. 내일도 이어 가요.`
    if (streak > 0)
        return `어제까지 연속 ${streak}일째예요. 오늘 인증하면 ${streak + 1}일째가 돼요.`
    return '오늘 인증하면 1일째부터 시작해요.'
}
