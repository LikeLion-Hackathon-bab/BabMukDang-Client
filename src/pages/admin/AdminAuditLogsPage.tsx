import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { useAuditLogs } from '@/query/adminQuery'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { formatReportDate } from '@/lib/reportCopy'
import { auditActionLabel, isAdminForbidden } from '@/lib/adminCopy'
import { AdminForbidden, AdminGate } from './AdminGate'

const TARGET_LABEL: Record<string, string> = {
    MEMBER: '회원',
    ARTICLE: '게시물',
    COMMENT: '댓글',
    POST: '공고',
    REPORT: '신고'
}

// /admin/audit-logs: 관리자 처리 기록(최신부터)
export function AdminAuditLogsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('처리 기록')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <AuditLogList />
        </AdminGate>
    )
}

function AuditLogList() {
    const query = useAuditLogs()
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    if (query.isLoading) return <LoadingText text="처리 기록을 불러오는 중…" />
    if (isAdminForbidden(query.error)) return <AdminForbidden />
    if (query.isError && !query.data)
        return (
            <LoadError
                text="처리 기록을 불러오지 못했어요."
                onRetry={() => query.refetch()}
            />
        )
    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            {items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title="아직 처리 기록이 없어요."
                />
            ) : (
                <ul aria-label="처리 기록">
                    {items.map(log => (
                        <li
                            key={log.id}
                            className="border-gray-2 flex flex-col gap-4 border-b px-20 py-12">
                            <div className="flex items-center justify-between gap-8">
                                <span className="text-body1-semibold text-black">
                                    {auditActionLabel(log.action)}
                                </span>
                                <span className="text-caption-regular text-gray-5 shrink-0">
                                    {formatReportDate(log.createdAt)}
                                </span>
                            </div>
                            <span className="text-body2-medium text-gray-7">
                                {TARGET_LABEL[log.targetType] ?? log.targetType}{' '}
                                #{log.targetId}
                                {log.beforeState && log.afterState && (
                                    <span className="text-gray-5">
                                        {' '}
                                        ({log.beforeState} → {log.afterState})
                                    </span>
                                )}
                            </span>
                            {log.reason && (
                                <span className="text-caption-regular text-gray-6 break-words">
                                    {log.reason}
                                </span>
                            )}
                            <span className="text-caption-regular text-gray-5">
                                관리자 #{log.adminId}
                                {log.reportId && (
                                    <>
                                        {' · '}
                                        <Link
                                            to={`/admin/reports/${log.reportId}`}
                                            className="text-gray-7 relative inline-flex min-h-44 items-center underline before:absolute before:-inset-x-4 before:inset-y-0 before:content-['']">
                                            신고 #{log.reportId}
                                        </Link>
                                    </>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
            {query.hasNextPage && (
                <button
                    type="button"
                    disabled={query.isFetchingNextPage}
                    onClick={() => query.fetchNextPage()}
                    className="text-body2-semibold text-gray-7 border-gray-2 mx-20 mt-16 min-h-44 rounded-full border">
                    {query.isFetchingNextPage ? '불러오는 중…' : '더 보기'}
                </button>
            )}
        </div>
    )
}
