import { useHeader } from '@/hooks'
import { useEffect } from 'react'
import { useGetMyArticles } from '@/query/articlesQuery'
import { ArticleSummaryResponse } from '@/apis/dto'
import { EmptyViewIcon } from '@/assets/icons'
import { TabHeader } from '@/components/shared/TabHeader'
import { PeriodFilter } from '@/components/features/profile/PeriodFilter'
import { usePeriodSearch } from '@/components/features/profile/usePeriodSearch'
import { PERIOD_REJECTED, type PeriodKey } from '@/lib/statsPeriod'
import { apiErrorOf } from '@/lib/serverCopy'

type HistoryType = 'written' | 'tagged'
const HISTORY_TABS: { key: HistoryType; label: string }[] = [
    { key: 'written', label: '내가 올린 글' },
    { key: 'tagged', label: '태그된 글' }
]
// 기본은 전체(기간 없이 예전처럼 모두 보여 준다)
const HISTORY_PERIODS: PeriodKey[] = ['all', '7d', '30d', '3m', 'custom']

export function BobCheckHistoryPage() {
    const { setTitle, resetHeader } = useHeader()
    const { period, today, select, setCustom, params, setParams } =
        usePeriodSearch(HISTORY_PERIODS, 'all')
    const type: HistoryType =
        params.get('type') === 'tagged' ? 'tagged' : 'written'
    useEffect(() => {
        setTitle('지난 밥 인증 내역')
        return () => {
            resetHeader()
        }
    }, [])
    return (
        <div className="flex flex-col gap-16 pb-40">
            <TabHeader
                tabs={HISTORY_TABS}
                activeTab={type}
                ariaLabel="밥 인증 내역 종류"
                idPrefix="bob-history"
                onTabChange={key =>
                    setParams(
                        prev => {
                            const next = new URLSearchParams(prev)
                            next.set('type', key)
                            return next
                        },
                        { replace: true }
                    )
                }
            />
            <PeriodFilter
                keys={HISTORY_PERIODS}
                period={period}
                today={today}
                onSelect={select}
                onCustomChange={setCustom}
            />
            <div
                id="bob-history-panel"
                role="tabpanel"
                aria-labelledby={`bob-history-tab-${type}`}>
                {/* 직접 고른 기간이 틀리면 요청하지 않는다 */}
                {!period.error && (
                    <HistoryList
                        type={type}
                        range={
                            period.key === 'all'
                                ? null
                                : { from: period.from, to: period.to }
                        }
                    />
                )}
            </div>
        </div>
    )
}

function HistoryList({
    type,
    range
}: {
    type: HistoryType
    range: { from: string; to: string } | null
}) {
    const {
        data: articles,
        isLoading,
        error,
        refetch
    } = useGetMyArticles({
        type,
        from: range?.from,
        to: range?.to
    })
    const list = articles?.data.content ?? []
    // 빈 상태·오류(19번 V4, 20번 BV7)
    if (isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                밥 인증 내역을 불러오는 중…
            </p>
        )
    if (apiErrorOf(error).code === 'INVALID_PERIOD')
        return (
            <p
                role="alert"
                className="text-body2-medium text-primary-700 py-20 text-center break-keep">
                {PERIOD_REJECTED}
            </p>
        )
    if (error)
        return (
            <div role="alert">
                <button
                    type="button"
                    className="rounded-12 text-body2-semibold text-gray-7 mt-24 min-h-44 w-full bg-white px-16"
                    onClick={() => refetch()}>
                    밥 인증 내역을 불러오지 못했어요. 다시 불러오기
                </button>
            </div>
        )
    if (list.length === 0)
        return (
            <div
                role="status"
                className="flex flex-col items-center gap-10 py-80">
                <EmptyViewIcon aria-hidden="true" />
                <span className="text-body1-semibold text-gray-5 text-center break-keep">
                    {range
                        ? '이 기간에는 기록이 없어요'
                        : type === 'tagged'
                          ? '아직 태그된 밥 인증이 없어요'
                          : '아직 밥 인증 내역이 없어요'}
                </span>
                <span className="text-caption-medium text-gray-5 text-center break-keep">
                    {type === 'tagged'
                        ? '친구가 식사 인증에 나를 태그하면 여기에 모여요.'
                        : '홈에서 먹은 밥을 올려 보세요.'}
                </span>
            </div>
        )
    return (
        <div className="grid grid-cols-3 justify-items-center gap-12">
            {list.map((article, index) => {
                const date = articleDate(article)
                const prevDate = index > 0 ? articleDate(list[index - 1]) : ''
                return (
                    <BobCheckHistoryItem
                        key={article.articleId}
                        article={article}
                        showDate={date !== prevDate}
                        tagged={type === 'tagged'}
                    />
                )
            })}
        </div>
    )
}

function BobCheckHistoryItem({
    article,
    showDate,
    tagged
}: {
    article: ArticleSummaryResponse
    showDate: boolean
    tagged: boolean
}) {
    const date = articleDate(article)
    return (
        <div className="rounded-12 bg-gray-3 relative aspect-square w-full max-w-110 overflow-hidden">
            {article.imageUrl && (
                <img
                    loading="lazy"
                    decoding="async"
                    className="rounded-12 h-full w-full object-cover"
                    src={article.imageUrl}
                    alt={
                        tagged
                            ? `${date} ${article.authorUsername}님의 밥 인증 사진`
                            : `${date} 밥 인증 사진`
                    }
                />
            )}
            {/* badge_date */}
            {showDate && (
                <div className="bg-gray-1 absolute top-10 left-10 flex items-center justify-center rounded-full px-8 py-3">
                    <span className="text-caption-10 text-gray-7">{date}</span>
                </div>
            )}
        </div>
    )
}

// 기간을 식사한 날(meal_date)로 거르므로 배지·묶음도 식사한 날로 맞춘다. 없으면 올린 날.
const articleDate = (article: ArticleSummaryResponse) =>
    formatDate(article.mealDate || article.createdAt)

const formatDate = (date: string) => {
    const [, month, day] = date.split('T')[0].split('-')
    return `${month}/${day}`
}
