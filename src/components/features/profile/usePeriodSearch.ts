import { useSearchParams } from 'react-router-dom'

import { kstTodayIso, resolvePeriod, type PeriodKey } from '@/lib/statsPeriod'

// 기간을 주소(?period=&from=&to=)에 둔다. 상세로 갔다가 뒤로 와도 같은 기간이 남는다.
export function usePeriodSearch(allowed: PeriodKey[], fallback: PeriodKey) {
    const [params, setParams] = useSearchParams()
    const today = kstTodayIso()
    const period = resolvePeriod(
        {
            period: params.get('period'),
            from: params.get('from'),
            to: params.get('to')
        },
        today,
        allowed,
        fallback
    )

    const select = (key: PeriodKey) =>
        setParams(
            prev => {
                const next = new URLSearchParams(prev)
                next.set('period', key)
                if (key === 'custom') {
                    // 지금 보던 기간으로 시작한다
                    next.set('from', period.from || period.to || today)
                    next.set('to', period.to || today)
                } else {
                    next.delete('from')
                    next.delete('to')
                }
                return next
            },
            { replace: true }
        )

    const setCustom = (field: 'from' | 'to', value: string) =>
        setParams(
            prev => {
                const next = new URLSearchParams(prev)
                next.set('period', 'custom')
                if (!next.has('from')) next.set('from', period.from)
                if (!next.has('to')) next.set('to', period.to)
                next.set(field, value)
                return next
            },
            { replace: true }
        )

    return { period, today, select, setCustom, params, setParams }
}
