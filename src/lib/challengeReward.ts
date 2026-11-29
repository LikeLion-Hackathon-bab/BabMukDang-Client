import type { ChallengeStatusResponse } from '@/apis/challenge'

// 주간 챌린지 보상 박스 상태.
// 받은 뒤 다시 불러오면 weekRewardAvailable 은 false 가 되므로
// weekRewardClaimed 를 함께 봐야 새로고침 뒤에도 '쿠폰 보관함 보기'가 남는다.
export function weekRewardBox(
    data:
        | Pick<
              ChallengeStatusResponse,
              'weekRewardAvailable' | 'weekRewardClaimed'
          >
        | undefined,
    claimedHere: boolean
): { show: boolean; claimed: boolean } {
    const claimed = claimedHere || Boolean(data?.weekRewardClaimed)
    return { show: claimed || Boolean(data?.weekRewardAvailable), claimed }
}
