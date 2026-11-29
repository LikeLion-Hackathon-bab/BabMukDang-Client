import { useHeader } from '@/hooks'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { Link, useLocation, useNavigationType } from 'react-router-dom'
import { useMyArticlesInfinite } from '@/query/myArticlesQuery'
import { toBobHistoryCells, BobHistoryCell } from '@/lib/bobHistory'
import { EmptyViewIcon } from '@/assets/icons'

// 상세에서 뒤로 왔을 때 보던 자리로 돌아가도록 스크롤 위치를 기록한다.
// 스크롤은 창이 아니라 Layout의 <main>이 한다.
const SCROLL_KEY = 'bob-history-scroll'
// 기록 단위는 이 탭의 방문 기록 칸 번호(react-router가 history.state.idx에 둔다).
// location.key는 새로고침하면 'default'가 되어 다른 방문과 겹친다.
const entryKey = () => {
    const idx = (window.history.state as { idx?: unknown } | null)?.idx
    return typeof idx === 'number' ? String(idx) : null
}
const readScroll = (key: string | null) => {
    if (key == null) return null
    try {
        const v = sessionStorage.getItem(`${SCROLL_KEY}:${key}`)
        return v == null ? null : Number(v)
    } catch {
        return null
    }
}
const writeScroll = (key: string | null, top: number) => {
    if (key == null) return
    try {
        sessionStorage.setItem(`${SCROLL_KEY}:${key}`, String(Math.round(top)))
    } catch {
        // 사생활 보호 모드 등에서 저장이 막혀도 화면은 그대로 쓴다
    }
}

export function BobCheckHistoryPage() {
    const { setTitle, resetHeader } = useHeader()
    const {
        data,
        isLoading,
        error,
        refetch,
        fetchNextPage,
        hasNextPage,
        isFetchingNextPage,
        isFetchNextPageError
    } = useMyArticlesInfinite()
    const location = useLocation()
    const navType = useNavigationType()
    const rootRef = useRef<HTMLDivElement>(null)
    const sentinelRef = useRef<HTMLDivElement>(null)
    const restored = useRef(false)

    const list = useMemo(
        () => data?.pages.flatMap(p => p?.data?.content ?? []) ?? [],
        [data]
    )
    const cells = useMemo(() => toBobHistoryCells(list), [list])

    useEffect(() => {
        setTitle('지난 밥 인증 내역')
        return () => {
            resetHeader()
        }
    }, [])

    // 칸을 누를 때 지금 위치를 적어 둔다. 스크롤 이벤트로 적으면 다음 화면으로 바뀌며
    // 줄어든 높이에 맞춰 잘린 값이 덮어쓸 수 있다.
    const rememberScroll = () => {
        const main = rootRef.current?.closest('main')
        if (main) writeScroll(entryKey(), main.scrollTop)
    }

    // 뒤로 오기(POP)일 때만 되돌린다. 새로 들어오면 맨 위에서 시작한다.
    useLayoutEffect(() => {
        if (restored.current || cells.length === 0) return
        const main = rootRef.current?.closest('main')
        if (!main) return
        restored.current = true
        const top = navType === 'POP' ? readScroll(entryKey()) : null
        main.scrollTop = top ?? 0
    }, [cells.length, navType, location.key])

    // 끝에 닿으면 다음 쪽
    useEffect(() => {
        const el = sentinelRef.current
        const main = rootRef.current?.closest('main')
        if (!el || !hasNextPage || isFetchNextPageError) return
        const io = new IntersectionObserver(
            entries => {
                if (entries.some(e => e.isIntersecting) && !isFetchingNextPage)
                    fetchNextPage()
            },
            { root: main ?? null, rootMargin: '300px 0px' }
        )
        io.observe(el)
        return () => io.disconnect()
    }, [hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

    // 빈 상태·오류(19번 V4, 20번 BV7)
    if (isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                밥 인증 내역을 불러오는 중…
            </p>
        )
    if (error && list.length === 0)
        return (
            <button
                type="button"
                className="rounded-12 text-body2-semibold text-gray-7 mt-40 min-h-44 w-full bg-white px-16"
                onClick={() => refetch()}>
                밥 인증 내역을 불러오지 못했어요. 다시 불러오기
            </button>
        )
    if (list.length === 0)
        return (
            <div
                role="status"
                className="flex flex-col items-center gap-10 py-80">
                <EmptyViewIcon aria-hidden="true" />
                <span className="text-body1-semibold text-gray-5 text-center break-keep">
                    아직 밥 인증 내역이 없어요
                </span>
                <span className="text-caption-medium text-gray-5 text-center break-keep">
                    홈에서 먹은 밥을 올려 보세요.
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
function BobCheckHistoryItem({
    cell,
    onOpen
}: {
    cell: BobHistoryCell
    onOpen: () => void
}) {
    const { article, dateText, meal, label } = cell
    const chip = [dateText, meal].filter(Boolean).join(' ')
    return (
        <Link
            to={`/post/${article.articleId}`}
            onClick={onOpen}
            aria-label={`${label}, 게시글 보기`}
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
                    className="bg-gray-1/95 text-caption-10 text-gray-7 absolute top-10 left-10 rounded-full px-8 py-3 shadow-[0_0_2px_rgba(0,0,0,0.25)]">
                    {chip}
                </span>
            )}
        </Link>
    )
}
