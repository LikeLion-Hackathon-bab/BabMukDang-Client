import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    cancelRedemption,
    getCurrentRedemption,
    getMyCoupons,
    startRedemption
} from '@/apis/coupon'

export const useMyCoupons = () =>
    useQuery({ queryKey: ['myCoupons'], queryFn: () => getMyCoupons() })

const redemptionKey = (couponId: number) => ['couponRedemption', couponId]

// 받은 사용 코드의 상태. 직원 승인을 기다리는(PENDING) 동안만 3초마다 다시 묻는다.
export const useCurrentRedemption = (couponId: number, enabled: boolean) =>
    useQuery({
        queryKey: redemptionKey(couponId),
        queryFn: () => getCurrentRedemption(couponId),
        enabled,
        refetchInterval: query =>
            query.state.data?.data?.status === 'PENDING' ? 3000 : false
    })

export const useStartRedemption = (
    couponId: number,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: () => startRedemption(couponId),
        onSuccess: res => cache.setQueryData(redemptionKey(couponId), res),
        onError
    })
}

export const useCancelRedemption = (
    couponId: number,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: () => cancelRedemption(couponId),
        onSuccess: () =>
            cache.invalidateQueries({ queryKey: redemptionKey(couponId) }),
        onError
    })
}
