import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    claimChallengeReward,
    getMyChallenge,
    RewardType
} from '@/apis/challenge'

export const useMyChallenge = () =>
    useQuery({ queryKey: ['myChallenge'], queryFn: getMyChallenge })

export const useClaimChallengeReward = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (type: RewardType) => claimChallengeReward(type),
        onSuccess: () => {
            cache.invalidateQueries({ queryKey: ['myChallenge'] })
            cache.invalidateQueries({ queryKey: ['myCoupons'] })
            onSuccess()
        },
        onError
    })
}
