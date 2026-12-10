import { parseServerTime } from '@/lib/serverTime'
import { redeemMessageFor } from '@/lib/referralStatus'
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
import { signupReferralErrorMessage } from '@/lib/referralError'

export const useMyReferrals = () =>
    useQuery({ queryKey: ['myReferrals'], queryFn: getMyReferrals })

// 추천 현황: 내 코드로 가입한 친구들과 보상 상태
export const useReferralStatus = () =>
    useQuery({ queryKey: ['referralStatus'], queryFn: getReferralStatus })

// 등록 응답에는 본문이 없어서, 등록 직후 현황을 읽어 쿠폰을 약속해도 되는지 정한다.
export const redeemSuccessMessage = async (): Promise<string> => {
    try {
        return redeemMessageFor(
            (await getReferralStatus()).data?.invited?.status
        )
    } catch {
        return redeemMessageFor(undefined) // 현황을 못 읽어도 등록은 성공했다
    }
}

// 쓸 수 있는(미사용·미만료) 가장 최근 코드를 돌려주고, 없으면 새로 만든다.
export const useEnsureReferral = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: async (): Promise<{ code: string; link: string }> => {
            // 친구가 방금 쓴 코드를 다시 나눠 주지 않게 캐시가 아니라 서버 값을 본다(전역 staleTime 30초, C-SP3)
            const mine = await cache.fetchQuery({
                queryKey: ['myReferrals'],
                queryFn: getMyReferrals,
                staleTime: 0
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

// 가입을 마치고 링크 코드를 자동 등록할 때(가입 완료 안내)
export const signupRedeemErrorMessage = (e: unknown) => {
    if (!isAxiosError(e)) return referralErrorMessage()
    const data = e.response?.data as { code?: string } | undefined
    return signupReferralErrorMessage(e.response?.status, data?.code)
}

export const useRedeemReferral = (
    onSuccess: (message: string) => void,
    onError: (message: string, error: unknown) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: async (code: string) => {
            await redeemReferral(code.trim())
            return redeemSuccessMessage()
        },
        onSuccess: message => {
            // 코드 등록은 친구 맺기이기도 해서 친구·홈 목록도 새로 읽는다
            for (const queryKey of [
                ['referralStatus'],
                ['friends'],
                ['homeArticles']
            ])
                cache.invalidateQueries({ queryKey })
            onSuccess(message)
        },
        onError: e => onError(redeemErrorMessage(e), e)
    })
}
