import { useEffect, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { clsx as cn } from 'clsx'

import { useHeader } from '@/hooks'
import {
    useAdminReport,
    useResolveReport,
    useSetContentHidden,
    useSetMemberStatus
} from '@/query/adminQuery'
import type { AdminReportDetail, ModerationAction } from '@/apis/admin'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import {
    REPORT_STATUS_LABEL,
    REPORT_TARGET_LABEL,
    formatReportDate,
    reportReasonLabel
} from '@/lib/reportCopy'
import {
    MEMBER_STATUS_LABEL,
    REPORT_CONFLICT_MESSAGE,
    auditActionLabel,
    isAdminForbidden,
    isReportConflict,
    moderationErrorMessage
} from '@/lib/adminCopy'
import { useNoticeStore } from '@/store/noticeStore'
import { AdminForbidden, AdminGate } from './AdminGate'
import { ReasonDialog } from './ReasonDialog'

type Dialog =
    | { kind: 'resolve'; action: ModerationAction }
    | { kind: 'activate' }
    | { kind: 'restore' }

export function AdminReportDetailPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('신고 상세')
        return () => resetHeader()
    }, [])
    const { reportId } = useParams()
    return (
        <AdminGate>
            <ReportDetail reportId={Number(reportId)} />
        </AdminGate>
    )
}

export function ReportDetail({ reportId }: { reportId: number }) {
    const query = useAdminReport(reportId)
    const cache = useQueryClient()
    const show = useNoticeStore(state => state.show)
    const resolve = useResolveReport(reportId)
    const memberStatus = useSetMemberStatus(reportId)
    const contentHidden = useSetContentHidden(reportId)
    const [dialog, setDialog] = useState<Dialog | null>(null)
    const [dialogError, setDialogError] = useState<string | null>(null)
    const [conflict, setConflict] = useState<string | null>(null)
    const report = query.data?.data

    if (query.isLoading) return <LoadingText text="신고를 불러오는 중…" />
    if (isAdminForbidden(query.error)) return <AdminForbidden />
    if (!report)
        return (
            <LoadError
                text="신고를 불러오지 못했어요."
                onRetry={() => query.refetch()}
            />
        )

    const contentType =
        report.targetType === 'ARTICLE' || report.targetType === 'COMMENT'
            ? report.targetType
            : null
    const targetLabel = REPORT_TARGET_LABEL[report.targetType]
    const member = report.targetMember
    const memberIsAdmin = member?.role === 'ROLE_ADMIN'
    const pending =
        resolve.isPending || memberStatus.isPending || contentHidden.isPending

    const close = () => {
        setDialog(null)
        setDialogError(null)
    }
    const fail = (error: unknown) => {
        // 다른 관리자가 먼저 처리했으면 창을 닫고 새 상태를 다시 받는다
        if (isReportConflict(error)) {
            close()
            setConflict(REPORT_CONFLICT_MESSAGE)
            void query.refetch()
            void cache.invalidateQueries({ queryKey: ['adminReports'] })
            return
        }
        setDialogError(moderationErrorMessage(error))
    }
    const done = (message: string) => {
        close()
        setConflict(null)
        show(message)
    }

    const confirm = (reason: string) => {
        if (!dialog || pending) return
        if (dialog.kind === 'resolve') {
            resolve.mutate(
                {
                    action: dialog.action,
                    note: reason,
                    version: report.version
                },
                { onSuccess: () => done('처리했어요.'), onError: fail }
            )
        } else if (dialog.kind === 'activate' && member) {
            memberStatus.mutate(
                { memberId: member.memberId, status: 'ACTIVE', reason },
                {
                    onSuccess: () =>
                        done(`${member.username}님 정지를 풀었어요.`),
                    onError: fail
                }
            )
        } else if (dialog.kind === 'restore' && contentType) {
            contentHidden.mutate(
                {
                    type: contentType,
                    id: report.targetId,
                    hidden: false,
                    reason
                },
                {
                    onSuccess: () => done(`${targetLabel}을 복구했어요.`),
                    onError: fail
                }
            )
        }
    }

    return (
        <div className="flex flex-col gap-12 pt-8 pb-40">
            {conflict && (
                <p
                    role="alert"
                    className="rounded-12 bg-primary-100 text-body2-semibold text-primary-800 px-16 py-12">
                    {conflict}
                </p>
            )}
            <Card title="신고 내용">
                <div className="flex items-center justify-between gap-8">
                    <span className="text-body1-semibold text-black">
                        {targetLabel} · {reportReasonLabel(report.reason)}
                    </span>
                    <StatusChip report={report} />
                </div>
                {report.detail && (
                    <p className="text-body2-medium text-gray-7 break-words whitespace-pre-line">
                        {report.detail}
                    </p>
                )}
                <dl className="text-caption-regular text-gray-5 grid grid-cols-[auto_1fr] gap-x-8 gap-y-2">
                    <dt>신고 번호</dt>
                    <dd>#{report.reportId}</dd>
                    <dt>신고한 날</dt>
                    <dd>{formatReportDate(report.createdAt)}</dd>
                    <dt>같은 대상</dt>
                    <dd>{report.sameTargetCount}건</dd>
                    {report.resolvedAt && (
                        <>
                            <dt>처리한 날</dt>
                            <dd>{formatReportDate(report.resolvedAt)}</dd>
                        </>
                    )}
                    {report.resolutionNote && (
                        <>
                            <dt>처리 메모</dt>
                            <dd className="break-words">
                                {report.resolutionNote}
                            </dd>
                        </>
                    )}
                </dl>
            </Card>

            <Card title={`신고된 ${targetLabel}`}>
                <TargetPreview report={report} />
                {contentType &&
                    report.target?.exists &&
                    report.target.hidden && (
                        <button
                            type="button"
                            onClick={() => setDialog({ kind: 'restore' })}
                            className="border-gray-2 text-body2-semibold text-gray-7 min-h-44 rounded-full border px-16">
                            복구
                        </button>
                    )}
            </Card>

            <Card title="대상 회원">
                {member ? (
                    <div className="flex items-center justify-between gap-8">
                        <div className="flex min-w-0 flex-col">
                            <span className="text-body1-semibold break-words text-black">
                                {member.username}
                                {memberIsAdmin && (
                                    <span className="text-caption-medium text-gray-5">
                                        {' '}
                                        (관리자)
                                    </span>
                                )}
                            </span>
                            <span
                                className={cn(
                                    'text-caption-medium',
                                    member.status === 'SUSPENDED'
                                        ? 'text-primary-700'
                                        : 'text-gray-5'
                                )}>
                                {MEMBER_STATUS_LABEL[member.status] ??
                                    member.status}
                            </span>
                        </div>
                        {member.status === 'SUSPENDED' && (
                            <button
                                type="button"
                                onClick={() => setDialog({ kind: 'activate' })}
                                className="border-gray-2 text-body2-semibold text-gray-7 min-h-44 shrink-0 rounded-full border px-16">
                                정지 해제
                            </button>
                        )}
                    </div>
                ) : (
                    <p className="text-body2-medium text-gray-5">
                        회원 정보를 찾을 수 없어요.
                    </p>
                )}
            </Card>

            {report.status === 'RECEIVED' && (
                <Card title="처리하기">
                    <div className="flex flex-col gap-8">
                        <ActionButton
                            onClick={() =>
                                setDialog({
                                    kind: 'resolve',
                                    action: 'DISMISS'
                                })
                            }>
                            문제 없음(기각)
                        </ActionButton>
                        {contentType && (
                            <ActionButton
                                danger
                                onClick={() =>
                                    setDialog({
                                        kind: 'resolve',
                                        action: 'HIDE_CONTENT'
                                    })
                                }>
                                숨기기
                            </ActionButton>
                        )}
                        {member && !memberIsAdmin && (
                            <ActionButton
                                danger
                                onClick={() =>
                                    setDialog({
                                        kind: 'resolve',
                                        action: 'SUSPEND_MEMBER'
                                    })
                                }>
                                {report.targetType === 'MEMBER'
                                    ? '회원 정지'
                                    : '작성자 정지'}
                            </ActionButton>
                        )}
                    </div>
                </Card>
            )}

            <Card title="처리 기록">
                {report.history.length === 0 ? (
                    <p className="text-body2-medium text-gray-5">
                        아직 처리 기록이 없어요.
                    </p>
                ) : (
                    <ul className="flex flex-col gap-10">
                        {report.history.map(log => (
                            <li
                                key={log.id}
                                className="flex flex-col gap-2">
                                <span className="text-body2-semibold text-gray-7">
                                    {auditActionLabel(log.action)}
                                    <span className="text-caption-regular text-gray-5">
                                        {' · '}
                                        {formatReportDate(log.createdAt)} ·
                                        관리자 #{log.adminId}
                                    </span>
                                </span>
                                {log.reason && (
                                    <span className="text-caption-regular text-gray-6 break-words">
                                        {log.reason}
                                    </span>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            {dialog && (
                <ReasonDialog
                    {...dialogCopy(dialog, report, targetLabel)}
                    pending={pending}
                    error={dialogError}
                    onConfirm={confirm}
                    onClose={close}
                />
            )}
        </div>
    )
}

function dialogCopy(
    dialog: Dialog,
    report: AdminReportDetail,
    targetLabel: string
) {
    const name = report.targetMember?.username ?? '이 회원'
    const together = '같은 대상의 다른 대기 신고도 함께 닫혀요.'
    if (dialog.kind === 'activate')
        return {
            title: `${name}님 정지를 풀까요?`,
            description: '정지를 풀면 다시 앱을 쓸 수 있어요.',
            confirmText: '정지 해제',
            required: true
        }
    if (dialog.kind === 'restore')
        return {
            title: `${targetLabel}을 다시 보이게 할까요?`,
            description: '복구하면 다른 회원에게 다시 보여요.',
            confirmText: '복구',
            required: true
        }
    if (dialog.action === 'DISMISS')
        return {
            title: '문제 없음으로 처리할까요?',
            description: together,
            confirmText: '문제 없음',
            // 기각도 사유가 있어야 한다(서버 400 MODERATION_REASON_REQUIRED)
            required: true
        }
    if (dialog.action === 'HIDE_CONTENT')
        return {
            title: `이 ${targetLabel}을 숨길까요?`,
            description: `숨기면 다른 회원에게 보이지 않아요. ${together}`,
            confirmText: '숨기기',
            danger: true,
            required: true
        }
    return {
        title: `${name}님을 정지할까요?`,
        description: `정지하면 그 회원은 앱을 쓸 수 없어요. ${together}`,
        confirmText: '정지하기',
        danger: true,
        required: true
    }
}

function Card({ title, children }: { title: string; children: ReactNode }) {
    return (
        <section className="rounded-12 flex flex-col gap-10 bg-white px-16 py-14">
            <h2 className="text-caption-medium text-gray-5">{title}</h2>
            {children}
        </section>
    )
}

function StatusChip({ report }: { report: AdminReportDetail }) {
    return (
        <span
            className={cn(
                'text-caption-medium shrink-0 rounded-full px-8 py-4',
                report.status === 'RECEIVED'
                    ? 'bg-primary-100 text-primary-700'
                    : 'bg-gray-1 text-gray-6'
            )}>
            {REPORT_STATUS_LABEL[report.status]}
        </span>
    )
}

function ActionButton({
    danger = false,
    onClick,
    children
}: {
    danger?: boolean
    onClick: () => void
    children: ReactNode
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'text-body1-semibold min-h-48 rounded-full',
                danger ? 'bg-primary-700 text-white' : 'bg-gray-1 text-gray-7'
            )}>
            {children}
        </button>
    )
}

function TargetPreview({ report }: { report: AdminReportDetail }) {
    const target = report.target
    if (!target || !target.exists)
        return (
            <p className="text-body2-medium text-gray-5">
                대상이 지워져 볼 수 없어요.
            </p>
        )
    return (
        <div className="flex flex-col gap-8">
            {target.hidden && (
                <span className="text-caption-medium bg-gray-7 self-start rounded-full px-8 py-4 text-white">
                    숨김
                </span>
            )}
            {report.targetType === 'ARTICLE' && target.imageUrl && (
                <img
                    src={target.imageUrl}
                    alt="신고된 게시물 사진"
                    className="rounded-12 bg-gray-2 aspect-square w-full max-w-240 object-cover"
                />
            )}
            {target.text ? (
                <p className="text-body1-medium text-gray-7 break-words whitespace-pre-line">
                    {target.text}
                </p>
            ) : (
                <p className="text-body2-medium text-gray-5">글이 없어요.</p>
            )}
            {report.targetType === 'COMMENT' && target.articleId && (
                <span className="text-caption-regular text-gray-5">
                    게시물 #{target.articleId}의 댓글
                </span>
            )}
            {report.targetType === 'OWNER_NEWS' && (
                <Link
                    to="/admin/owner-news"
                    className="text-body2-semibold text-gray-6 flex min-h-44 items-center self-start underline">
                    가게 소식은 가게 소식 관리에서 내려요
                </Link>
            )}
        </div>
    )
}
