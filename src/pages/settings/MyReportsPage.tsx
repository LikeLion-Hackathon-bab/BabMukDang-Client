import { useEffect } from 'react'

import { useHeader } from '@/hooks'
import { useMyReports } from '@/query/reportQuery'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import {
    REPORT_STATUS_LABEL,
    REPORT_TARGET_LABEL,
    formatReportDate,
    reportReasonLabel
} from '@/lib/reportCopy'
// 글자 묶음 클래스(text-body1-semibold 등)를 색 클래스와 같이 쓰므로 tailwind-merge 대신 clsx 로 잇는다
import { clsx as cn } from 'clsx'
import { EmptyState } from '@/components/shared/EmptyState'

// 설정 > 내 신고 내역. 최신부터(서버 순서 그대로)
export function MyReportsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('내 신고 내역')
        return () => resetHeader()
    }, [])
    const { data, isLoading, isError, refetch } = useMyReports()
    const list = data?.data ?? []

    if (isLoading) return <LoadingText text="신고 내역을 불러오는 중…" />
    if (isError && !data)
        return (
            <LoadError
                text="신고 내역을 불러오지 못했어요."
                onRetry={() => refetch()}
            />
        )

    return (
        <div className="rounded-12 mt-12 mb-24 flex flex-col bg-white">
            {list.length === 0 ? (
                <EmptyState
                    className="px-16 py-60"
                    title="신고한 내역이 없어요."
                />
            ) : (
                <ul aria-label="내 신고 내역">
                    {list.map(report => (
                        <li
                            key={report.reportId}
                            className="border-gray-2 flex flex-col gap-4 border-b px-16 py-14 last:border-b-0">
                            <div className="flex items-center justify-between gap-8">
                                <span className="text-body1-semibold text-black">
                                    {REPORT_TARGET_LABEL[report.targetType]}
                                    <span className="text-gray-4"> · </span>
                                    {reportReasonLabel(report.reason)}
                                </span>
                                <span
                                    className={cn(
                                        'text-caption-medium rounded-full px-8 py-4 text-nowrap',
                                        report.status === 'RECEIVED'
                                            ? 'bg-primary-100 text-primary-700'
                                            : 'bg-gray-1 text-gray-6'
                                    )}>
                                    {REPORT_STATUS_LABEL[report.status]}
                                </span>
                            </div>
                            <span className="text-caption-regular text-gray-5">
                                {formatReportDate(report.createdAt)} 신고
                                {report.resolvedAt &&
                                    ` · ${formatReportDate(report.resolvedAt)} 처리`}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            <p className="text-caption-regular text-gray-5 px-20 pt-16 break-keep">
                신고한 내용은 상대에게 알리지 않아요. 확인 후 필요하면 글을
                숨기거나 이용을 막아요.
            </p>
        </div>
    )
}
