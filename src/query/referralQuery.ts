import { parseServerTime } from '@/lib/serverTime'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import {
    createReferral,
    getMyReferrals,
    getReferralStatus,
    inviteLinkOf,
    redeemReferral,
    referralErrorMessage
} from '@/apis/referral'

export const useMyReferrals = () =>
    useQuery({ queryKey: ['myReferrals'], queryFn: getMyReferrals })

// 추천 현황: 내 코드로 가입한 친구들과 보상 상태
export const useReferralStatus = () =>
    useQuery({ queryKey: ['referralStatus'], queryFn: getReferralStatus })

// 코드 등록에 성공했을 때 쓰는 안내. 쿠폰은 첫 밥 인증 뒤에 나온다(등록만으로는 없음).
export const REDEEM_SUCCESS_MESSAGE =
    '초대 코드를 등록했어요. 첫 밥 인증을 하면 쿠폰을 받아요.'

// 쓸 수 있는(미사용·미만료) 가장 최근 코드를 돌려주고, 없으면 새로 만든다.
export const useEnsureReferral = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: async (): Promise<{ code: string; link: string }> => {
            const mine = await cache.fetchQuery({
                queryKey: ['myReferrals'],
                queryFn: getMyReferrals
            })
            const now = Date.now()
            const usable = mine.data.find(
                item =>
                    !item.used &&
                    parseServerTime(item.expiresAt).getTime() > now
            )
            if (usable)
                return { code: usable.code, link: inviteLinkOf(usable.code) }
            const created = await createReferral()
            return { code: created.data.code, link: created.data.link }
        },
        onSuccess: () => cache.invalidateQueries({ queryKey: ['myReferrals'] })
    })
}

export const redeemErrorMessage = (e: unknown) => {
    if (!isAxiosError(e)) return referralErrorMessage()
    const data = e.response?.data as { code?: string } | undefined
    return referralErrorMessage(e.response?.status, data?.code)
}

export const useRedeemReferral = (
    onSuccess: () => void,
    onError: (message: string) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (code: string) => redeemReferral(code.trim()),
        onSuccess: () => {
            cache.invalidateQueries({ queryKey: ['referralStatus'] })
            onSuccess()
        },
        onError: e => onError(redeemErrorMessage(e))
    })
}
