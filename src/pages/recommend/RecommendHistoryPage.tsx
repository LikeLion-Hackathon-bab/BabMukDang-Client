import { useEffect } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { formatServerDateTime } from '@/lib/serverTime'
import { foldHistoryRows } from '@/lib/recommendHistoryGroup'
import {
    getMyRecommendationHistory,
    type MenuRecommendationHistoryItem
} from '@/apis/recommendation'
import { secondaryAction } from '@/components/features/recommend/recommendLinks'

const PAGE_SIZE = 20

// 앱 표준 시각 표기('YYYY년 M월 D일 오전/오후 h:mm'). 읽지 못하면 받은 글자 그대로
const formatWhen = (value: string) => formatServerDateTime(value) || value

const ratingText = { GOOD: '도움 됐어요', BAD: '별로였어요' } as const

// 지난 추천 기록(최신순). 추천 한 번 = 한 줄. 10분 안에 연달아 같은 결과면 한 줄로 접는다.
export function RecommendHistoryPage() {
    const { setTitle, showCenterElement, resetHeader } = useHeader()
    useEffect(() => {
        showCenterElement()
        setTitle('지난 추천')
        return () => resetHeader()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const history = useInfiniteQuery({
        queryKey: ['menu-recommendation', 'history'],
        queryFn: ({ pageParam }) =>
            getMyRecommendationHistory(pageParam, PAGE_SIZE),
        initialPageParam: 0,
        getNextPageParam: last => (last.last ? undefined : last.number + 1),
        retry: false
    })
    const rows = history.data?.pages.flatMap(p => p.content) ?? []
    const folded = foldHistoryRows(rows)

    return (
        <div className="flex w-full min-w-0 flex-col gap-16 px-20 pt-16 pb-120">
            <p className="text-caption-medium text-gray-5">
                최근 90일 동안 받은 추천이에요.
            </p>
            {history.isLoading && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    추천 기록을 불러오는 중…
                </p>
            )}
            {history.isError && (
                <div className="rounded-12 bg-gray-1 flex flex-col gap-8 p-16">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7">
                        추천 기록을 불러오지 못했어요.
                    </p>
                    <button
                        type="button"
                        className={secondaryAction}
                        disabled={history.isFetching}
                        onClick={() => history.refetch()}>
                        다시 시도
                    </button>
                </div>
            )}
            {history.isSuccess && rows.length === 0 && (
                <div className="flex flex-col gap-8">
                    <p
                        role="status"
                        className="text-body2-medium text-gray-6">
                        아직 받은 추천이 없어요.
                    </p>
                    <Link
                        to="/recommend"
                        className={secondaryAction}>
                        메뉴 추천받기
                    </Link>
                </div>
            )}
            {rows.length > 0 && (
                <ul
                    aria-label="추천 기록"
                    className="flex flex-col gap-8">
                    {folded.map(({ row, count }) => (
                        <HistoryRow
                            key={row.recommendationId}
                            row={row}
                            count={count}
                        />
                    ))}
                </ul>
            )}
            {history.hasNextPage && (
                <button
                    type="button"
                    className={secondaryAction}
                    disabled={history.isFetchingNextPage}
                    onClick={() => history.fetchNextPage()}>
                    {history.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
                </button>
            )}
        </div>
    )
}

function HistoryRow({
    row,
    count
}: {
    row: MenuRecommendationHistoryItem
    count: number
}) {
    return (
        <li className="rounded-12 shadow-drop-1 flex min-w-0 flex-col gap-4 bg-white px-16 py-12">
            <p className="text-caption-medium text-gray-5">
                <time dateTime={row.createdAt}>
                    {formatWhen(row.createdAt)}
                </time>
                {count > 1 && ` · ${count}번 받음`}
            </p>
            <p className="text-body2-semibold min-w-0 break-words">
                {row.topLabel
                    ? `${row.topLabel}${row.itemCount > 1 ? ` 외 ${row.itemCount - 1}개` : ''}`
                    : '추천할 메뉴가 없었어요'}
            </p>
            <p className="text-caption-medium text-gray-6 min-w-0 break-words">
                {row.selected
                    ? `고른 메뉴: ${row.selected.label}`
                    : '고른 메뉴 없음'}
                {row.rating && ` · ${ratingText[row.rating]}`}
            </p>
        </li>
    )
}
