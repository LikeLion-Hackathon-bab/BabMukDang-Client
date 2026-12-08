import { useEffect, type ReactNode } from 'react'

import { useHeader } from '@/hooks'
import type { MyStatistics } from '@/apis/statistics'
import { useMyStatistics } from '@/query/statisticsQuery'
import { PeriodFilter } from '@/components/features/profile/PeriodFilter'
import { usePeriodSearch } from '@/components/features/profile/usePeriodSearch'
import { PERIOD_REJECTED, type PeriodKey } from '@/lib/statsPeriod'
import { apiErrorOf } from '@/lib/serverCopy'
import { EmptyState } from '@/components/shared/EmptyState'

const STATS_PERIODS: PeriodKey[] = ['7d', '30d', '3m', 'custom']
const STATS_EMPTY = '이 기간에는 기록이 없어요'
const STATS_ERROR = '통계를 불러오지 못했어요. 다시 불러오기'

const TIME_OF_DAY: {
    key: keyof MyStatistics['timeOfDay']
    label: string
    hours: string
}[] = [
    { key: 'breakfast', label: '아침', hours: '5시~11시' },
    { key: 'lunch', label: '점심', hours: '11시~16시' },
    { key: 'dinner', label: '저녁', hours: '16시~21시' },
    { key: 'lateNight', label: '야식', hours: '21시~5시' }
]

/** 셀 것이 하나도 없으면 빈 기간 */
function isEmptyStatistics(s: MyStatistics) {
    return (
        s.mealCount === 0 &&
        s.taggedCount === 0 &&
        s.togetherCount === 0 &&
        s.meetingsCompleted === 0
    )
}

// 막대는 보조 표시다. 항목 이름과 횟수를 글자로 같이 적어 색·길이만으로 읽지 않게 한다.
function BarList({
    rows
}: {
    rows: { key: string; label: string; sub?: string; count: number }[]
}) {
    const max = Math.max(1, ...rows.map(r => r.count))
    return (
        <ul className="flex flex-col gap-12">
            {rows.map(row => (
                <li
                    key={row.key}
                    className="flex flex-col gap-4">
                    <div className="flex items-baseline justify-between gap-8">
                        <span className="text-body2-semibold min-w-0 break-keep text-black">
                            {row.label}
                            {row.sub && (
                                <span className="text-caption-regular text-gray-5 ml-4">
                                    {row.sub}
                                </span>
                            )}
                        </span>
                        <span className="text-body2-medium text-gray-7 shrink-0">
                            {row.count}회
                        </span>
                    </div>
                    <div
                        aria-hidden="true"
                        className="bg-gray-1 h-8 w-full overflow-hidden rounded-full">
                        <div
                            className="bg-primary-main h-full rounded-full"
                            style={{ width: `${(row.count / max) * 100}%` }}
                        />
                    </div>
                </li>
            ))}
        </ul>
    )
}

function StatCards({ s }: { s: MyStatistics }) {
    const cards = [
        { label: '식사 인증', value: `${s.mealCount}회` },
        { label: '태그된 식사', value: `${s.taggedCount}회` },
        { label: '함께 먹은 식사', value: `${s.togetherCount}회` },
        { label: '식사한 날', value: `${s.mealDays}일` },
        { label: '완료한 밥약', value: `${s.meetingsCompleted}번` }
    ]
    return (
        <dl className="grid grid-cols-2 gap-8">
            {cards.map(card => (
                <div
                    key={card.label}
                    className="rounded-12 flex min-w-0 flex-col gap-4 bg-white px-16 py-14">
                    <dt className="text-caption-medium text-gray-6 break-keep">
                        {card.label}
                    </dt>
                    <dd className="text-title2-bold text-black">
                        {card.value}
                    </dd>
                </div>
            ))}
        </dl>
    )
}

function Section({
    id,
    title,
    children
}: {
    id: string
    title: string
    children: ReactNode
}) {
    return (
        <section
            aria-labelledby={id}
            className="rounded-12 flex flex-col gap-12 bg-white px-16 py-16">
            <h2
                id={id}
                className="text-body1-semibold text-black">
                {title}
            </h2>
            {children}
        </section>
    )
}

function StatsBody({ s }: { s: MyStatistics }) {
    if (isEmptyStatistics(s))
        return (
            <p
                role="status"
                className="text-body1-semibold text-gray-5 py-60 text-center break-keep">
                {STATS_EMPTY}
            </p>
        )
    const timeRows = TIME_OF_DAY.map(t => ({
        key: t.key,
        label: t.label,
        sub: t.hours,
        count: s.timeOfDay[t.key]
    }))
    return (
        <div className="flex flex-col gap-12">
            <StatCards s={s} />
            <Section
                id="stats-top-foods"
                title="자주 먹은 음식">
                {s.topFoods.length === 0 ? (
                    <EmptyState
                        size="inline"
                        className="items-start text-left"
                        title="이 기간에 고른 음식 기록이 없어요"
                    />
                ) : (
                    <BarList
                        rows={s.topFoods.map(f => ({
                            key: f.code,
                            label: f.label,
                            count: f.count
                        }))}
                    />
                )}
            </Section>
            <Section
                id="stats-time-of-day"
                title="식사 시간대">
                {s.mealCount === 0 ? (
                    <EmptyState
                        size="inline"
                        className="items-start text-left"
                        title="이 기간에 올린 식사 인증이 없어요"
                    />
                ) : (
                    <BarList rows={timeRows} />
                )}
            </Section>
            <p className="text-caption-regular text-gray-5 break-keep">
                내가 올린 식사 인증과 친구가 나를 태그한 글로 셌어요.
            </p>
        </div>
    )
}

export function MyStatsPage() {
    const { setTitle, resetHeader } = useHeader()
    const { period, today, select, setCustom } = usePeriodSearch(
        STATS_PERIODS,
        '30d'
    )
    const stats = useMyStatistics(period.range)

    useEffect(() => {
        setTitle('내 식사 통계')
        return () => resetHeader()
    }, [])

    return (
        <div className="flex flex-col gap-20 pt-12 pb-40">
            <PeriodFilter
                keys={STATS_PERIODS}
                period={period}
                today={today}
                onSelect={select}
                onCustomChange={setCustom}
            />
            {period.range === null ? null : stats.isLoading ? (
                <p
                    role="status"
                    className="text-body2-medium text-gray-5 py-40 text-center">
                    통계를 불러오는 중…
                </p>
            ) : apiErrorOf(stats.error).code === 'INVALID_PERIOD' ? (
                // 다시 불러도 같은 답이라 버튼 없이 기간을 고르게 한다
                <p
                    role="alert"
                    className="text-body2-medium text-primary-700 py-20 text-center break-keep">
                    {PERIOD_REJECTED}
                </p>
            ) : stats.isError || !stats.data ? (
                <div role="alert">
                    <button
                        type="button"
                        className="rounded-12 text-body2-semibold text-gray-7 min-h-44 w-full bg-white px-16"
                        onClick={() => stats.refetch()}>
                        {STATS_ERROR}
                    </button>
                </div>
            ) : (
                <StatsBody s={stats.data} />
            )}
        </div>
    )
}
