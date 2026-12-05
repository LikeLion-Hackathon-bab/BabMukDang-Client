import { useHeader } from '@/hooks'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { useMyArticlesInfinite } from '@/query/myArticlesQuery'
import { toBobHistoryCells, BobHistoryCell } from '@/lib/bobHistory'
import { EmptyViewIcon } from '@/assets/icons'
import { TabHeader } from '@/components/shared/TabHeader'
import { PeriodFilter } from '@/components/features/profile/PeriodFilter'
import { usePeriodSearch } from '@/components/features/profile/usePeriodSearch'
import { PERIOD_REJECTED, type PeriodKey } from '@/lib/statsPeriod'
import { apiErrorOf } from '@/lib/serverCopy'
import {
    LoadingSkeleton,
    PhotoGridSkeleton
} from '@/components/shared/Skeleton'

type HistoryType = 'written' | 'tagged'
const HISTORY_TABS: { key: HistoryType; label: string }[] = [
    { key: 'written', label: '내가 올린 글' },
    { key: 'tagged', label: '태그된 글' }
]
// 기본은 전체(기간 없이 예전처럼 모두 보여 준다)
const HISTORY_PERIODS: PeriodKey[] = ['all', '7d', '30d', '3m', 'custom']

// 상세에서 뒤로 왔을 때 보던 자리로 돌아가도록 스크롤 위치를 기록한다.
// 스크롤은 창이 아니라 Layout의 <main>이 한다.
const SCROLL_KEY = 'bob-history-scroll'
// 기록 단위는 이 탭의 방문 기록 칸 번호(react-router가 history.state.idx에 둔다).
// location.key는 새로고침하면 'default'가 되어 다른 방문과 겹친다.
const entryKey = () => {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx
    return typeof idx === 'number' ? String(idx) : null
}
type SavedScroll = { top: number; pages: number }
// 같은 칸 번호라도 탭·기간을 바꾸면(주소를 replace) 다른 목록이므로 종류와 기간까지 키에 넣는다.
// 다른 탭·기간에서 적어 둔 위치로 되돌리지 않는다.
const storageKey = (entry: string, scope: string) =>
    `${SCROLL_KEY}:${entry}:${scope}`
const readScroll = (
    entry: string | null,
    scope: string
): SavedScroll | null => {
    if (entry == null) return null
    try {
        const v = JSON.parse(
            sessionStorage.getItem(storageKey(entry, scope)) ?? 'null'
        )
        return v && typeof v.top === 'number' && typeof v.pages === 'number'
            ? v
            : null
    } catch {
        return null
    }
}
const writeScroll = (
    entry: string | null,
    scope: string,
    value: SavedScroll | null
) => {
    if (entry == null) return
    try {
        if (value)
            sessionStorage.setItem(
                storageKey(entry, scope),
                JSON.stringify(value)
            )
        else sessionStorage.removeItem(storageKey(entry, scope))
    } catch {
        // 사생활 보호 모드 등에서 저장이 막혀도 화면은 그대로 쓴다
    }
}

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
    const range =
        period.key === 'all' ? null : { from: period.from, to: period.to }
    // 탭·기간이 바뀌면 목록을 새로 붙여 쪽·스크롤 되돌리기 상태를 처음부터 시작한다
    const scope = `${type}:${period.key}:${range ? `${range.from}~${range.to}` : ''}`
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
                        key={scope}
                        scope={scope}
                        type={type}
                        range={range}
                    />
                )}
            </div>
        </div>
    )
}

function HistoryList({
    scope,
    type,
    range
}: {
    scope: string
    type: HistoryType
    range: { from: string; to: string } | null
}) {
    const {
        data,
        isLoading,
        error,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetching,
        isFetchingNextPage,
        isFetchNextPageError
    } = useMyArticlesInfinite({ type, from: range?.from, to: range?.to })
    const location = useLocation()
    const navType = useNavigationType()
    const rootRef = useRef<HTMLDivElement>(null)
    const sentinelRef = useRef<HTMLDivElement>(null)
    const restored = useRef(false)

    // 쪽 번호로 끊어 받으므로 그 사이 새 글이 생기면 쪽이 밀려 같은 글이 두 번 올 수 있다
    const list = useMemo(() => {
        const seen = new Set<number>()
        return (data?.pages.flatMap(p => p?.data?.content ?? []) ?? []).filter(
            a => !seen.has(a.articleId) && !!seen.add(a.articleId)
        )
    }, [data])
    const pageCount = data?.pages.length ?? 0
    const cells = useMemo(() => toBobHistoryCells(list), [list])

    // 칸을 누를 때 지금 위치를 적어 둔다. 스크롤 이벤트로 적으면 다음 화면으로 바뀌며
    // 줄어든 높이에 맞춰 잘린 값이 덮어쓸 수 있다.
    const rememberScroll = () => {
        const main = rootRef.current?.closest('main')
        if (main)
            writeScroll(entryKey(), scope, {
                top: main.scrollTop,
                pages: pageCount
            })
    }

    // 새로 들어오면(PUSH·REPLACE, 탭·기간 바꾸기 포함) 같은 칸 번호에 남은 지난 기록을 지운다
    useEffect(() => {
        if (navType !== 'POP') writeScroll(entryKey(), scope, null)
    }, [])

    // 뒤로 오기(POP)일 때만 되돌린다. 새로 들어오거나 탭·기간을 바꾸면 맨 위에서 시작한다.
    // 캐시가 비어 첫 쪽만 있으면, 누를 때 받아 둔 쪽 수만큼 더 받은 뒤 되돌린다.
    useLayoutEffect(() => {
        if (restored.current || cells.length === 0) return
        const main = rootRef.current?.closest('main')
        if (!main) return
        const saved = navType === 'POP' ? readScroll(entryKey(), scope) : null
        if (saved && pageCount < saved.pages && hasNextPage) {
            if (!isFetching && !isFetchNextPageError) fetchNextPage()
            if (!isFetchNextPageError) return
        }
        restored.current = true
        main.scrollTop = saved?.top ?? 0
    }, [
        cells.length,
        pageCount,
        hasNextPage,
        isFetching,
        isFetchNextPageError,
        navType,
        location.key,
        scope
    ])

    // 끝에 닿으면 다음 쪽
    useEffect(() => {
        const el = sentinelRef.current
        const main = rootRef.current?.closest('main')
        if (!el || !hasNextPage || isFetching || isFetchNextPageError) return
        const io = new IntersectionObserver(
            entries => {
                // 다시 받기(무효화 뒤) 중에 부르면 그 요청을 취소하므로 받는 중에는 부르지 않는다
                if (entries.some(e => e.isIntersecting)) fetchNextPage()
            },
            { root: main ?? null, rootMargin: '300px 0px' }
        )
        io.observe(el)
        return () => io.disconnect()
    }, [hasNextPage, isFetching, isFetchNextPageError, fetchNextPage])

    // 빈 상태·오류(19번 V4, 20번 BV7)
    if (isLoading)
        return (
            <LoadingSkeleton text="밥 인증 내역을 불러오는 중…">
                <PhotoGridSkeleton />
            </LoadingSkeleton>
        )
    if (apiErrorOf(error).code === 'INVALID_PERIOD')
        return (
            <p
                role="alert"
                className="text-body2-medium text-primary-700 py-20 text-center break-keep">
                {PERIOD_REJECTED}
            </p>
        )
    if (error && list.length === 0)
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
        <div
            ref={rootRef}
            className="pt-20 pb-20">
            <ul className="grid grid-cols-3 justify-items-center gap-12">
                {cells.map(cell => (
                    <li
                        key={cell.article.articleId}
                        className="w-full max-w-110">
                        <BobCheckHistoryItem
                            cell={cell}
                            tagged={type === 'tagged'}
                            onOpen={rememberScroll}
                        />
                    </li>
                ))}
            </ul>
            <div
                ref={sentinelRef}
                aria-hidden="true"
                className="h-1"
            />
            {isFetchingNextPage && (
                <p className="text-caption-medium text-gray-5 py-16 text-center">
                    더 불러오는 중…
                </p>
            )}
            {isFetchNextPageError && (
                <button
                    type="button"
                    className="rounded-12 text-body2-semibold text-gray-7 mt-16 min-h-44 w-full bg-white px-16"
                    onClick={() => fetchNextPage()}>
                    더 불러오지 못했어요. 다시 불러오기
                </button>
            )}
        </div>
    )
}

// 칸을 누르면 그 게시글 상세(댓글 화면)로 간다. 피드에서 사라진 지난 글도 상세는 열린다.
// 날짜·끼니는 식사한 날(mealDate) 기준이다(기간도 식사한 날로 거른다). 없으면 올린 날.
function BobCheckHistoryItem({
    cell,
    tagged,
    onOpen
}: {
    cell: BobHistoryCell
    tagged: boolean
    onOpen: () => void
}) {
    const { article, dateText, meal, label } = cell
    const chip = [dateText, meal].filter(Boolean).join(' ')
    // 태그된 글은 남이 쓴 글이라 누구 글인지 함께 읽어 준다
    const name =
        tagged && article.authorUsername
            ? `${article.authorUsername}님의 ${label}`
            : label
    return (
        <Link
            to={`/post/${article.articleId}`}
            onClick={onOpen}
            aria-label={`${name}, 게시글 보기`}
            className="rounded-12 bg-gray-3 focus-visible:outline-primary-main relative block aspect-square w-full overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 active:opacity-80">
            {article.imageUrl && (
                <img
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                    src={article.imageUrl}
                    alt=""
                />
            )}
            {/* badge_date: 날짜가 바뀌는 첫 칸은 "11/30 점심", 나머지는 끼니만 */}
            {chip && (
                <span
                    aria-hidden="true"
                    className="bg-gray-1/95 text-caption-medium text-gray-7 absolute top-10 left-10 rounded-full px-8 py-3 whitespace-nowrap shadow-[0_0_2px_rgba(0,0,0,0.25)]">
                    {chip}
                </span>
            )}
        </Link>
    )
}
