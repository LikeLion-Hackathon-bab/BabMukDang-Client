import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    approveRedemption,
    getMerchantHistory,
    getMerchantMe,
    verifyRedemptionCode
} from '@/apis/merchant'

// 가맹점 직원인지. 직원이 아니면 403 이라 다시 묻지 않는다(프로필 메뉴를 숨김)
export const useMerchantMe = () =>
    useQuery({
        queryKey: ['merchantMe'],
        queryFn: getMerchantMe,
        retry: false,
        staleTime: 5 * 60 * 1000
    })

export const useMerchantHistory = (enabled: boolean) =>
    useQuery({
        queryKey: ['merchantHistory'],
        queryFn: getMerchantHistory,
        enabled
    })

export const useVerifyCode = () =>
    useMutation({ mutationFn: (code: string) => verifyRedemptionCode(code) })

export const useApproveRedemption = () => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (v: {
            redemptionId: number
            code: string
            minOrderConfirmed: boolean
        }) => approveRedemption(v.redemptionId, v.code, v.minOrderConfirmed),
        onSettled: () =>
            cache.invalidateQueries({ queryKey: ['merchantHistory'] })
    })
}
