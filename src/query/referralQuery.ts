import { parseServerTime } from '@/lib/serverTime'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { isAxiosError } from 'axios'
import {
    createReferral,
    getMyReferrals,
    inviteLinkOf,
    redeemReferral,
    referralErrorMessage
} from '@/apis/referral'

export const useMyReferrals = () =>
    useQuery({ queryKey: ['myReferrals'], queryFn: getMyReferrals })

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
    const data = e.response?.data as { message?: string } | undefined
    return referralErrorMessage(e.response?.status, data?.message)
}

export const useRedeemReferral = (
    onSuccess: () => void,
    onError: (message: string) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (code: string) => redeemReferral(code.trim()),
        onSuccess: () => {
            cache.invalidateQueries({ queryKey: ['myCoupons'] })
            onSuccess()
        },
        onError: e => onError(redeemErrorMessage(e))
    })
}
