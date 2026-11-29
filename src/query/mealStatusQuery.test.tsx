import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const getMyMealStatus = vi.fn()
const updateMyMealStatus = vi.fn()
vi.mock('@/apis/mealStatus', () => ({
    getMyMealStatus: () => getMyMealStatus(),
    updateMyMealStatus: (action: string) => updateMyMealStatus(action)
}))

import { useUpdateMealStatus } from './mealStatusQuery'

const KEY = ['myMealStatus']
const fasting = {
    code: 200,
    message: '',
    data: {
        status: 'FASTING' as const,
        lastMealAt: null,
        fastingMinutes: 30,
        fastingHours: 0,
        secondsToAutoOff: 0
    }
}

function setup() {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={cache}>{children}</QueryClientProvider>
    )
    const invalidate = vi.spyOn(cache, 'invalidateQueries')
    return { cache, wrapper, invalidate }
}

afterEach(() => {
    vi.clearAllMocks()
})

describe('useUpdateMealStatus', () => {
    it('누르자마자 화면 값을 바꾸고, 끝나면 내 상태와 친구 식사 목록을 다시 받는다', async () => {
        const { cache, wrapper, invalidate } = setup()
        cache.setQueryData(KEY, fasting)
        let finish: () => void = () => {}
        updateMyMealStatus.mockReturnValue(
            new Promise<void>(resolve => (finish = resolve))
        )
        getMyMealStatus.mockResolvedValue(fasting)
        const onError = vi.fn()
        const { result } = renderHook(() => useUpdateMealStatus(onError), {
            wrapper
        })

        act(() => result.current.mutate('ATE_NOW'))
        await waitFor(() =>
            expect(cache.getQueryData<typeof fasting>(KEY)?.data.status).toBe(
                'FED'
            )
        )
        // 다른 값은 그대로 둔다
        expect(
            cache.getQueryData<typeof fasting>(KEY)?.data.fastingMinutes
        ).toBe(30)

        await act(async () => finish())
        await waitFor(() => expect(result.current.isSuccess).toBe(true))
        expect(onError).not.toHaveBeenCalled()
        expect(invalidate).toHaveBeenCalledWith({ queryKey: KEY })
        expect(invalidate).toHaveBeenCalledWith({
            queryKey: ['friends', 'meals']
        })
    })

    it('실패하면 이전 값으로 되돌리고 onError를 부른다', async () => {
        const { cache, wrapper } = setup()
        cache.setQueryData(KEY, fasting)
        updateMyMealStatus.mockRejectedValue(new Error('500'))
        // 다시 받기는 끝나지 않게 둔다. 되돌리기만으로 이전 값이 보여야 한다
        getMyMealStatus.mockReturnValue(new Promise(() => {}))
        const onError = vi.fn()
        const { result } = renderHook(() => useUpdateMealStatus(onError), {
            wrapper
        })

        act(() => result.current.mutate('ATE_NOW'))
        await waitFor(() => expect(result.current.isError).toBe(true))
        expect(onError).toHaveBeenCalledTimes(1)
        expect(cache.getQueryData<typeof fasting>(KEY)?.data.status).toBe(
            'FASTING'
        )
    })

    it('받아 둔 값이 없을 때 실패하면 임시 값을 지운다', async () => {
        const { cache, wrapper } = setup()
        updateMyMealStatus.mockRejectedValue(new Error('500'))
        const onError = vi.fn()
        const { result } = renderHook(() => useUpdateMealStatus(onError), {
            wrapper
        })

        act(() => result.current.mutate('SET_OFF'))
        await waitFor(() => expect(result.current.isError).toBe(true))
        expect(onError).toHaveBeenCalledTimes(1)
        expect(cache.getQueryData(KEY)).toBeUndefined()
    })
})
