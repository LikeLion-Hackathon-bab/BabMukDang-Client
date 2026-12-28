import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { useAdminInquiries } from '@/query/adminQuery'
import {
    INQUIRY_STATUS_LABEL,
    inquiryCategoryLabel,
    type InquiryStatus
} from '@/apis/inquiry'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { TabHeader } from '@/components/shared/TabHeader'
import { formatReportDate } from '@/lib/reportCopy'
import {
    INQUIRY_API_MISSING,
    isAdminForbidden,
    isInquiryApiMissing
} from '@/lib/adminCopy'
import { AdminForbidden, AdminGate } from './AdminGate'

const STATUSES: InquiryStatus[] = ['RECEIVED', 'ANSWERED']
const TAB_LABEL: Record<InquiryStatus, string> = {
    RECEIVED: '답변 전',
    ANSWERED: '답변함'
}

function readStatus(value: string | null): InquiryStatus {
    return STATUSES.includes(value as InquiryStatus)
        ? (value as InquiryStatus)
        : 'RECEIVED'
}

// /admin/inquiries?status=RECEIVED|ANSWERED: 회원 문의(TimeToEat #826)
export function AdminInquiriesPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('회원 문의')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <InquiryList />
        </AdminGate>
    )
}

function InquiryList() {
    const [params, setParams] = useSearchParams()
    const status = readStatus(params.get('status'))
    const query = useAdminInquiries(status)
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    const total = query.data?.pages[0]?.data.totalElements
    // 문의 답변 API 가 아직 없는 서버(404)는 오류 대신 빈 목록 안내
    const notReady = isInquiryApiMissing(query.error)
    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            <TabHeader
                tabs={STATUSES.map(value => ({
                    key: value,
                    label: TAB_LABEL[value]
                }))}
                activeTab={status}
                onTabChange={value =>
                    setParams({ status: value }, { replace: true })
                }
                ariaLabel="문의 상태"
            />
            {query.isLoading ? (
                <LoadingText text="문의를 불러오는 중…" />
            ) : isAdminForbidden(query.error) ? (
                <AdminForbidden />
            ) : notReady ? (
                <EmptyState
                    className="px-20 py-60"
                    title={INQUIRY_API_MISSING.title}
                    description={INQUIRY_API_MISSING.description}
                />
            ) : query.isError && !query.data ? (
                <LoadError
                    text="문의를 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title={
                        status === 'RECEIVED'
                            ? '답변할 문의가 없어요.'
                            : '답변한 문의가 없어요.'
                    }
                />
            ) : (
                <>
                    {total !== undefined && (
                        <p className="text-caption-medium text-gray-5 px-20 pt-8 pb-4">
                            {total}건
                            {status === 'RECEIVED' && ' · 오래된 것부터 보여요'}
                        </p>
                    )}
                    <ul aria-label={`${TAB_LABEL[status]} 문의 목록`}>
                        {items.map(item => (
                            <li
                                key={item.id}
                                className="border-gray-2 border-b">
                                <Link
                                    to={`/admin/inquiries/${item.id}`}
                                    className="flex min-h-44 flex-col gap-4 px-20 py-12">
                                    <span className="flex items-center justify-between gap-8">
                                        <span className="text-body1-semibold min-w-0 truncate text-black">
                                            {item.title}
                                        </span>
                                        <span className="text-caption-regular text-gray-5 shrink-0">
                                            {formatReportDate(
                                                status === 'ANSWERED'
                                                    ? item.answeredAt
                                                    : item.createdAt
                                            )}
                                        </span>
                                    </span>
                                    <span className="text-caption-regular text-gray-6">
                                        {inquiryCategoryLabel(item.category)}
                                        {' · '}
                                        {item.memberName ?? '알 수 없음'}
                                        {' · '}
                                        {INQUIRY_STATUS_LABEL[item.status]}
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                    {query.hasNextPage && (
                        <button
                            type="button"
                            disabled={query.isFetchingNextPage}
                            onClick={() => query.fetchNextPage()}
                            className="text-body2-semibold text-gray-7 border-gray-2 mx-20 mt-16 min-h-44 rounded-full border">
                            {query.isFetchingNextPage
                                ? '불러오는 중…'
                                : '더 보기'}
                        </button>
                    )}
                </>
            )}
        </div>
    )
}
