import { useQuery } from '@tanstack/react-query'

import { getMyStatistics } from '@/apis/statistics'
import type { DateRange } from '@/lib/statsPeriod'

// range 가 null 이면(직접 선택이 틀림) 요청하지 않는다
export const useMyStatistics = (range: DateRange | null) => {
    const from = range?.from ?? ''
    const to = range?.to ?? ''
    return useQuery({
        queryKey: ['myStatistics', from, to],
        queryFn: () => getMyStatistics({ from, to }),
        select: r => r.data,
        enabled: range !== null
    })
}
