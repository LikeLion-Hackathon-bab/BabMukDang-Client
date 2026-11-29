import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getMyMealStatus,
    MealStatusAction,
    MealStatusResponse,
    updateMyMealStatus
} from '@/apis/mealStatus'
import { BaseResponse } from '@/apis/dto'

const KEY = ['myMealStatus']

export const useMyMealStatus = () =>
    useQuery({ queryKey: KEY, queryFn: getMyMealStatus })

// 낙관적 갱신: 누르는 즉시 상태를 바꾸고, 실패하면 이전 값으로 되돌린다.
export const useUpdateMealStatus = (onError: () => void) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (action: MealStatusAction) => updateMyMealStatus(action),
        onMutate: async action => {
            await cache.cancelQueries({ queryKey: KEY })
            const prev =
                cache.getQueryData<BaseResponse<MealStatusResponse>>(KEY)
            const status: MealStatusResponse['status'] =
                action === 'ATE_NOW' ? 'FED' : 'FASTING'
            cache.setQueryData<BaseResponse<MealStatusResponse>>(KEY, old =>
                old
                    ? { ...old, data: { ...old.data, status } }
                    : {
                          code: 200,
                          message: '',
                          data: {
                              status,
                              lastMealAt: null,
                              fastingMinutes: 0,
                              fastingHours: 0,
                              secondsToAutoOff: 0
                          }
                      }
            )
            return { prev }
        },
        onError: (_e, _action, context) => {
            if (context?.prev) cache.setQueryData(KEY, context.prev)
            else cache.removeQueries({ queryKey: KEY })
            onError()
        },
        onSettled: () => {
            cache.invalidateQueries({ queryKey: KEY })
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        }
    })
}
