import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { getMyCoupons, redeemCoupon } from '@/apis/coupon'

export const useMyCoupons = () =>
    useQuery({ queryKey: ['myCoupons'], queryFn: () => getMyCoupons() })

export const useRedeemCoupon = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (couponId: number) => redeemCoupon(couponId),
        onSuccess: () => {
            cache.invalidateQueries({ queryKey: ['myCoupons'] })
            onSuccess()
        },
        onError
    })
}
