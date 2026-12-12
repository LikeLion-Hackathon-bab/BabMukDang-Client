import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { clsx as cn } from 'clsx'

import { useHeader } from '@/hooks'
import { useDecideAppeal, useSuspensionAppeals } from '@/query/adminQuery'
import type { AdminAppealItem, AppealStatus } from '@/apis/admin'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { buttonClass } from '@/components/shared/buttonStyle'
import { formatReportDate } from '@/lib/reportCopy'
import {
    MEMBER_STATUS_LABEL,
    appealDecisionErrorMessage,
    isAdminForbidden
} from '@/lib/adminCopy'
import { AdminForbidden, AdminGate } from './AdminGate'
import { ReasonDialog } from './ReasonDialog'

const STATUSES: AppealStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED']
const STATUS_LABEL: Record<AppealStatus, string> = {
    PENDING: '대기',
    ACCEPTED: '받아들임',
    REJECTED: '유지'
}
// 회원에게 보이는 답 길이(서버 SuspensionAppeal.NOTE_MAX)
const NOTE_MAX = 300

function readStatus(value: string | null): AppealStatus {
    return STATUSES.includes(value as AppealStatus)
        ? (value as AppealStatus)
        : 'PENDING'
}

// /admin/suspension-appeals?status=PENDING|ACCEPTED|REJECTED: 정지 회원의 이의 제기(C-UX14)
export function AdminAppealsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('정지 이의 제기')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <AppealList />
        </AdminGate>
    )
}

function AppealList() {
    const [params, setParams] = useSearchParams()
    const status = readStatus(params.get('status'))
    const query = useSuspensionAppeals(status)
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    const total = query.data?.pages[0]?.data.totalElements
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
                aria-label="이의 제기 상태"
                className="border-gray-2 flex border-b px-20">
                {STATUSES.map(value => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={status === value}
                        className={tabClass(status === value)}
                        onClick={() =>
                            setParams({ status: value }, { replace: true })
                        }>
                        {STATUS_LABEL[value]}
                    </button>
                ))}
            </div>
            {query.isLoading ? (
                <LoadingText text="이의 제기를 불러오는 중…" />
            ) : isAdminForbidden(query.error) ? (
                <AdminForbidden />
            ) : query.isError && !query.data ? (
                <LoadError
                    text="이의 제기를 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title={
                        status === 'PENDING'
                            ? '처리할 이의 제기가 없어요.'
                            : '처리한 이의 제기가 없어요.'
                    }
                />
            ) : (
                <>
                    {total !== undefined && (
                        <p className="text-caption-medium text-gray-5 px-20 pt-8 pb-4">
                            {total}건
                            {status === 'PENDING' && ' · 오래된 것부터 보여요'}
                        </p>
                    )}
                    <ul aria-label={`${STATUS_LABEL[status]} 이의 제기 목록`}>
                        {items.map(item => (
                            <AppealRow
                                key={item.appealId}
                                item={item}
                            />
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

function AppealRow({ item }: { item: AdminAppealItem }) {
    const [dialog, setDialog] = useState<'accept' | 'reject' | null>(null)
    const decide = useDecideAppeal()
    const error = decide.error ? appealDecisionErrorMessage(decide.error) : null
    const close = () => {
        setDialog(null)
        decide.reset()
    }
    return (
        <li className="border-gray-2 flex flex-col gap-6 border-b px-20 py-12">
            <div className="flex items-center justify-between gap-8">
                <span className="text-body1-semibold text-black">
                    {item.username ?? '알 수 없음'}
                    <span className="text-gray-5">
                        {' · '}
                        {item.memberStatus
                            ? MEMBER_STATUS_LABEL[item.memberStatus]
                            : '알 수 없음'}
                    </span>
                </span>
                <span className="text-caption-regular text-gray-5 shrink-0">
                    {formatReportDate(item.createdAt)}
                </span>
            </div>
            {(item.suspendReason || item.suspendedAt) && (
                <span className="text-caption-regular text-gray-6 break-words">
                    정지 {formatReportDate(item.suspendedAt)}
                    {item.suspendReason && ` · 사유: ${item.suspendReason}`}
                    {item.suspendReportId && (
                        <>
                            {' · '}
                            <Link
                                to={`/admin/reports/${item.suspendReportId}`}
                                className="text-gray-7 relative inline-flex min-h-44 items-center underline">
                                신고 #{item.suspendReportId}
                            </Link>
                        </>
                    )}
                </span>
            )}
            <p className="text-body2-medium text-gray-7 break-words whitespace-pre-line">
                {item.reason}
            </p>
            {item.status !== 'PENDING' ? (
                <span className="text-caption-regular text-gray-6 break-words">
                    {formatReportDate(item.decidedAt)}{' '}
                    {STATUS_LABEL[item.status]}
                    {item.decisionNote && ` · 답: ${item.decisionNote}`}
                </span>
            ) : (
                <div className="flex gap-8 pt-4">
                    <button
                        type="button"
                        onClick={() => setDialog('accept')}
                        className={buttonClass({ size: 'sm' })}>
                        받아들이고 정지 풀기
                    </button>
                    <button
                        type="button"
                        onClick={() => setDialog('reject')}
                        className={buttonClass({ size: 'sm', color: 'weak' })}>
                        정지 유지
                    </button>
                </div>
            )}
            {dialog && (
                <ReasonDialog
                    title={
                        dialog === 'accept'
                            ? '이의 제기를 받아들일까요?'
                            : '정지를 유지할까요?'
                    }
                    description={
                        dialog === 'accept'
                            ? '정지가 바로 풀리고 회원에게 알림이 가요.'
                            : '적은 답이 회원의 정지 안내 화면에 보여요.'
                    }
                    confirmText={dialog === 'accept' ? '정지 풀기' : '유지하기'}
                    danger={dialog === 'reject'}
                    required={dialog === 'reject'}
                    requiredLabel="회원에게 보일 답(꼭 적어 주세요)"
                    optionalLabel="회원에게 보일 답(선택)"
                    placeholder="예: 신고된 대화 기록을 다시 확인했어요."
                    max={NOTE_MAX}
                    pending={decide.isPending}
                    error={error}
                    onConfirm={note =>
                        decide.mutate(
                            {
                                appealId: item.appealId,
                                accept: dialog === 'accept',
                                note
                            },
                            { onSuccess: close }
                        )
                    }
                    onClose={close}
                />
            )}
        </li>
    )
}
