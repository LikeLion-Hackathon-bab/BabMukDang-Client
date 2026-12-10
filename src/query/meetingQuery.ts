import { useQuery } from '@tanstack/react-query'
import { getMeetings } from '@/apis/meeting'

import { useAuthStore } from '@/store'

export const useGetMeetings = () => {
    const userId = useAuthStore(state => state.userId)
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['meetings', userId],
        enabled: Boolean(userId),
        queryFn: getMeetings,
        // 카카오톡 등에서 약속을 잡고 돌아오면 새로 받는다(ST-09). 전역 기본값은 끈 상태다.
        refetchOnWindowFocus: true,
        // 전역 staleTime(30초)과 달리 탭에 들어올 때마다 새로 받는다(C-SP3)
        staleTime: 0
    })
    return { data: data?.data, isLoading, error, refetch }
}
