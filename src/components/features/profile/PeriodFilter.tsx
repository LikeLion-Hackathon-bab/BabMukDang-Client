import { useId } from 'react'

import { FilterList } from '@/components/shared/FilterList'
import {
    formatPeriodDate,
    PERIOD_LABELS,
    type PeriodKey
} from '@/lib/statsPeriod'

const inputClass =
    'rounded-12 border-gray-2 text-body2-medium min-h-44 w-full min-w-0 border bg-white px-12 text-black'

// 기간 칩(최근 7일·30일·3개월·직접 선택). 직접 선택이 틀리면 입력 아래에 이유를 보이고, 화면은 요청을 보내지 않는다.
export function PeriodFilter({
    keys,
    period,
    today,
    onSelect,
    onCustomChange
}: {
    keys: PeriodKey[]
    period: { key: PeriodKey; from: string; to: string; error: string | null }
    today: string
    onSelect: (key: PeriodKey) => void
    onCustomChange: (field: 'from' | 'to', value: string) => void
}) {
    const id = useId()
    const errorId = `${id}-error`
    const list = keys.map(key => ({ key, label: PERIOD_LABELS[key] }))
    const active = list.find(f => f.key === period.key) ?? list[0]
    return (
        <div className="flex flex-col gap-12">
            <FilterList
                filterList={list}
                activeFilter={active}
                setActiveFilter={f => onSelect(f.key as PeriodKey)}
                ariaLabel="기간"
                className="flex-wrap gap-x-8 gap-y-12"
            />
            {period.key === 'custom' && (
                <div className="flex flex-col gap-8">
                    <div className="grid grid-cols-2 gap-8">
                        <label className="flex min-w-0 flex-col gap-4">
                            <span className="text-caption-medium text-gray-6">
                                시작일
                            </span>
                            <input
                                type="date"
                                value={period.from}
                                max={today}
                                aria-invalid={!!period.error}
                                aria-describedby={
                                    period.error ? errorId : undefined
                                }
                                onChange={e =>
                                    onCustomChange('from', e.target.value)
                                }
                                className={inputClass}
                            />
                        </label>
                        <label className="flex min-w-0 flex-col gap-4">
                            <span className="text-caption-medium text-gray-6">
                                종료일
                            </span>
                            <input
                                type="date"
                                value={period.to}
                                max={today}
                                aria-invalid={!!period.error}
                                aria-describedby={
                                    period.error ? errorId : undefined
                                }
                                onChange={e =>
                                    onCustomChange('to', e.target.value)
                                }
                                className={inputClass}
                            />
                        </label>
                    </div>
                    {period.error && (
                        <p
                            id={errorId}
                            role="alert"
                            className="text-caption-medium text-primary-700">
                            {period.error}
                        </p>
                    )}
                </div>
            )}
            {period.key !== 'all' && !period.error && (
                <p className="text-caption-regular text-gray-5">
                    {formatPeriodDate(period.from)} ~{' '}
                    {formatPeriodDate(period.to)}
                </p>
            )}
        </div>
    )
}
