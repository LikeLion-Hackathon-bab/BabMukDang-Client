import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useInfiniteQuery } from '@tanstack/react-query'

import {
    getMyInquiries,
    INQUIRY_STATUS_LABEL,
    inquiryCategoryLabel,
    type InquiryStatus
} from '@/apis/inquiry'
import { formatServerMeetingTime } from '@/lib/serverTime'
import { useSubScreen } from './useSubScreen'

// 상태는 글자로 적는다(색만으로 나누지 않음)
export function StatusBadge({ status }: { status: InquiryStatus }) {
    const answered = status === 'ANSWERED'
    return (
        <span
            className={`text-caption-medium shrink-0 rounded-full px-8 py-3 ${answered ? 'bg-primary-100 text-primary-700' : 'bg-gray-1 text-gray-6'}`}>
            {INQUIRY_STATUS_LABEL[status] ?? INQUIRY_STATUS_LABEL.RECEIVED}
        </span>
    )
}

const newLinkClass =
    'text-body1-semibold flex min-h-52 items-center justify-center rounded-full bg-primary-main text-white'

export function InquiryListPage() {
    useSubScreen('내 문의 내역')
    const location = useLocation()
    const navigate = useNavigate()
    // 보낸 뒤 안내는 한 번만 보인다. 기록의 state 를 비워 새로고침·뒤로 때 다시 뜨지 않게 한다.
    const [notice] = useState(
        () => (location.state as { notice?: string } | null)?.notice
    )
    useEffect(() => {
        if (location.state)
            navigate(location.pathname + location.search, {
                replace: true,
                state: null
            })
    }, [])
    const query = useInfiniteQuery({
        queryKey: ['inquiries', 'me'],
        queryFn: ({ pageParam }) => getMyInquiries(pageParam),
        initialPageParam: 0,
        getNextPageParam: last =>
            last.data.last ? undefined : last.data.number + 1
    })
    const items = query.data?.pages.flatMap(p => p.data.content) ?? []

    return (
        <div className="flex flex-col gap-16 pt-8 pb-40">
            {notice && (
                <p
                    role="status"
                    className="rounded-12 text-body2-medium text-gray-7 bg-white p-16">
                    {notice}
                </p>
            )}
            {query.isLoading ? (
                <p className="text-body2-medium text-gray-5 py-40 text-center">
                    문의 내역을 불러오는 중…
                </p>
            ) : query.isError ? (
                <div role="alert">
                    <button
                        type="button"
                        className="rounded-12 text-body2-semibold text-gray-7 min-h-44 w-full bg-white px-16"
                        onClick={() => query.refetch()}>
                        문의 내역을 불러오지 못했어요. 다시 불러오기
                    </button>
                </div>
            ) : items.length === 0 ? (
                <div
                    role="status"
                    className="flex flex-col items-center gap-8 py-60">
                    <span className="text-body1-semibold text-gray-5">
                        아직 보낸 문의가 없어요
                    </span>
                    <span className="text-caption-medium text-gray-5 text-center break-keep">
                        궁금한 점이나 불편한 점을 알려 주세요.
                    </span>
                </div>
            ) : (
                <ul className="rounded-12 flex flex-col bg-white">
                    {items.map(item => (
                        <li
                            key={item.id}
                            className="border-gray-2 border-b last:border-b-0">
                            <Link
                                to={`/settings/inquiries/${item.id}`}
                                className="flex min-h-52 items-center justify-between gap-12 px-16 py-12">
                                <span className="flex min-w-0 flex-col gap-4">
                                    <span className="text-body1-medium truncate text-black">
                                        {item.title}
                                    </span>
                                    <span className="text-caption-regular text-gray-5">
                                        {inquiryCategoryLabel(item.category)} ·{' '}
                                        {formatServerMeetingTime(
                                            item.createdAt
                                        )}
                                    </span>
                                </span>
                                <StatusBadge status={item.status} />
                            </Link>
                        </li>
                    ))}
                </ul>
            )}
            {query.hasNextPage && (
                <button
                    type="button"
                    disabled={query.isFetchingNextPage}
                    onClick={() => query.fetchNextPage()}
                    className="text-body2-medium text-gray-6 min-h-44">
                    {query.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
                </button>
            )}
            {query.isFetchNextPageError && (
                <p
                    role="alert"
                    className="text-body2-medium text-primary-700 text-center">
                    더 불러오지 못했어요. 다시 눌러 주세요.
                </p>
            )}
            <Link
                to="/settings/inquiries/new"
                className={newLinkClass}>
                문의하기
            </Link>
        </div>
    )
}
