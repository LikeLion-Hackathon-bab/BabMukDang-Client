import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clsx as cn } from 'clsx'

import { useHeader } from '@/hooks'
import { useAdminReports } from '@/query/adminQuery'
import type { ReportStatus } from '@/apis/report'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import {
    REPORT_STATUS_LABEL,
    REPORT_TARGET_LABEL,
    formatReportDate,
    reportReasonLabel
} from '@/lib/reportCopy'
import { isAdminForbidden } from '@/lib/adminCopy'
import { AdminForbidden, AdminGate } from './AdminGate'

const STATUSES: ReportStatus[] = ['RECEIVED', 'ACTIONED', 'DISMISSED']

function readStatus(value: string | null): ReportStatus {
    return STATUSES.includes(value as ReportStatus)
        ? (value as ReportStatus)
        : 'RECEIVED'
}

// /admin/reports?status=RECEIVED|ACTIONED|DISMISSED. 탭: 대기 / 처리됨(조치함·문제 없음)
export function AdminReportsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('신고 관리')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <AdminReportList />
        </AdminGate>
    )
}

function AdminReportList() {
    const [params, setParams] = useSearchParams()
    const status = readStatus(params.get('status'))
    const pending = status === 'RECEIVED'
    const query = useAdminReports(status)
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    const total = query.data?.pages[0]?.data.totalElements
    const go = (next: ReportStatus) =>
        setParams({ status: next }, { replace: true })

    const tabClass = (active: boolean) =>
        cn(
            'text-body1-semibold flex min-h-44 flex-1 items-center justify-center border-b-2',
            active
                ? 'border-primary-main text-primary-700'
                : 'border-transparent text-gray-5'
        )

    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            <div
                role="tablist"
                aria-label="신고 상태"
                className="border-gray-2 flex border-b px-20">
                <button
                    type="button"
                    role="tab"
                    aria-selected={pending}
                    className={tabClass(pending)}
                    onClick={() => go('RECEIVED')}>
                    대기
                </button>
                <button
                    type="button"
                    role="tab"
                    aria-selected={!pending}
                    className={tabClass(!pending)}
                    onClick={() => go('ACTIONED')}>
                    처리됨
                </button>
            </div>
            <div className="flex items-center justify-between gap-8 px-20 py-8">
                {pending ? (
                    <span className="text-caption-medium text-gray-5">
                        오래된 신고부터 보여요
                    </span>
                ) : (
                    <div
                        role="group"
                        aria-label="처리 결과"
                        className="flex gap-8">
                        {(['ACTIONED', 'DISMISSED'] as const).map(value => (
                            <button
                                key={value}
                                type="button"
                                aria-pressed={status === value}
                                onClick={() => go(value)}
                                className={cn(
                                    'text-body2-semibold min-h-44 rounded-full border px-14',
                                    status === value
                                        ? 'border-gray-7 bg-gray-7 text-white'
                                        : 'border-gray-2 text-gray-6'
                                )}>
                                {value === 'ACTIONED' ? '조치함' : '문제 없음'}
                            </button>
                        ))}
                    </div>
                )}
                <div className="flex shrink-0 gap-12">
                    <Link
                        to="/admin/owner-applications"
                        className="text-body2-semibold text-gray-6 flex min-h-44 items-center underline">
                        가게 신청
                    </Link>
                    <Link
                        to="/admin/owner-news"
                        className="text-body2-semibold text-gray-6 flex min-h-44 items-center underline">
                        가게 소식
                    </Link>
                    <Link
                        to="/admin/audit-logs"
                        className="text-body2-semibold text-gray-6 flex min-h-44 items-center underline">
                        처리 기록
                    </Link>
                </div>
            </div>
            {query.isLoading ? (
                <LoadingText text="신고를 불러오는 중…" />
            ) : isAdminForbidden(query.error) ? (
                <AdminForbidden />
            ) : query.isError && !query.data ? (
                <LoadError
                    text="신고를 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title={
                        pending
                            ? '처리할 신고가 없어요.'
                            : '처리한 신고가 없어요.'
                    }
                />
            ) : (
                <>
                    {total !== undefined && (
                        <p className="text-caption-medium text-gray-5 px-20 pb-4">
                            {total}건
                        </p>
                    )}
                    <ul
                        aria-label={`${pending ? '대기' : REPORT_STATUS_LABEL[status]} 신고 목록`}>
                        {items.map(item => (
                            <li key={item.reportId}>
                                <Link
                                    to={`/admin/reports/${item.reportId}`}
                                    className="border-gray-2 flex min-h-64 flex-col gap-4 border-b px-20 py-12">
                                    <div className="flex items-center justify-between gap-8">
                                        <span className="text-body1-semibold text-black">
                                            {
                                                REPORT_TARGET_LABEL[
                                                    item.targetType
                                                ]
                                            }
                                            <span className="text-gray-4">
                                                {' · '}
                                            </span>
                                            {reportReasonLabel(item.reason)}
                                        </span>
                                        {item.sameTargetCount > 1 && (
                                            <span className="text-caption-medium bg-primary-100 text-primary-700 shrink-0 rounded-full px-8 py-4">
                                                같은 대상 {item.sameTargetCount}
                                                건
                                            </span>
                                        )}
                                    </div>
                                    <span className="text-body2-medium text-gray-7 break-words">
                                        대상 회원{' '}
                                        {item.targetMemberName ?? '알 수 없음'}
                                    </span>
                                    <span className="text-caption-regular text-gray-5">
                                        #{item.reportId} ·{' '}
                                        {formatReportDate(item.createdAt)} 신고
                                        {item.resolvedAt &&
                                            ` · ${formatReportDate(item.resolvedAt)} ${REPORT_STATUS_LABEL[item.status]}`}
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
