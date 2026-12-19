import {
    useInfiniteQuery,
    useMutation,
    useQueryClient
} from '@tanstack/react-query'
import {
    decideOwnerApplication,
    getOwnerApplications,
    getOwnerNews,
    hideOwnerNews,
    setMerchantSuspended,
    type OwnerApplicationStatus,
    type OwnerNewsStatus
} from '@/apis/adminOwner'

const PAGE_SIZE = 20

export const useOwnerApplications = (status: OwnerApplicationStatus) =>
    useInfiniteQuery({
        queryKey: ['adminOwnerApplications', status],
        queryFn: ({ pageParam }) =>
            getOwnerApplications(status, pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        // 다른 운영자가 먼저 결정했을 수 있어 들어올 때마다 새로 받는다
        staleTime: 0,
        retry: false
    })

export const useOwnerNewsAdmin = (status: OwnerNewsStatus) =>
    useInfiniteQuery({
        queryKey: ['adminOwnerNews', status],
        queryFn: ({ pageParam }) => getOwnerNews(status, pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1,
        staleTime: 0,
        retry: false
    })

// 처리 뒤 목록·처리 기록, 사용자 앱 동네소식을 같이 새로 받는다
function useRefreshOwner() {
    const cache = useQueryClient()
    return () =>
        Promise.all([
            cache.invalidateQueries({ queryKey: ['adminOwnerApplications'] }),
            cache.invalidateQueries({ queryKey: ['adminOwnerNews'] }),
            cache.invalidateQueries({ queryKey: ['auditLogs'] }),
            cache.invalidateQueries({
                queryKey: ['notifications', 'LOCAL_NEWS']
            })
        ])
}

export const useDecideOwnerApplication = () => {
    const refresh = useRefreshOwner()
    return useMutation({
        mutationFn: (vars: { id: number; approve: boolean; reason?: string }) =>
            decideOwnerApplication(vars.id, {
                approve: vars.approve,
                reason: vars.reason
            }),
        onSuccess: () => refresh()
    })
}

export const useHideOwnerNews = () => {
    const refresh = useRefreshOwner()
    return useMutation({
        mutationFn: (vars: { id: number; reason: string }) =>
            hideOwnerNews(vars.id, vars.reason),
        onSuccess: () => refresh()
    })
}

export const useSetMerchantSuspended = () => {
    const refresh = useRefreshOwner()
    return useMutation({
        mutationFn: (vars: {
            merchantId: number
            suspend: boolean
            reason: string
        }) => setMerchantSuspended(vars.merchantId, vars.suspend, vars.reason),
        onSuccess: () => refresh()
    })
}
