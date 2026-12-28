import { type ReactNode, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import {
    useDecideOwnerApplication,
    useOwnerApplications
} from '@/query/adminOwnerQuery'
import type {
    AdminOwnerApplication,
    OwnerApplicationStatus
} from '@/apis/adminOwner'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { TabHeader } from '@/components/shared/TabHeader'
import { ConfirmDialog } from '@/components/shared/SheetDialog'
import { buttonClass } from '@/components/shared/buttonStyle'
import { formatReportDate } from '@/lib/reportCopy'
import { isAdminForbidden } from '@/lib/adminCopy'
import {
    BUSINESS_STATUS_LABEL,
    MERCHANT_STATUS_LABEL,
    OWNER_APPLICATION_STATUS_LABEL,
    kakaoPlaceLink,
    ownerAdminErrorMessage
} from '@/lib/ownerAdminCopy'
import { getOwnerCertificate } from '@/apis/adminOwner'
import { apiErrorOf } from '@/lib/serverCopy'
import { useNoticeStore } from '@/store/noticeStore'
import { AdminForbidden, AdminGate } from './AdminGate'
import { ReasonDialog } from './ReasonDialog'

const STATUSES: OwnerApplicationStatus[] = ['PENDING', 'APPROVED', 'REJECTED']

function readStatus(value: string | null): OwnerApplicationStatus {
    return STATUSES.includes(value as OwnerApplicationStatus)
        ? (value as OwnerApplicationStatus)
        : 'PENDING'
}

// /admin/owner-applications?status=PENDING|APPROVED|REJECTED. 사장님 가게 신청 확인(C-OW2)
export function AdminOwnerApplicationsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('가게 신청')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <ApplicationList />
        </AdminGate>
    )
}

type Dialog = { kind: 'approve' | 'reject'; item: AdminOwnerApplication }

function ApplicationList() {
    const [params, setParams] = useSearchParams()
    const status = readStatus(params.get('status'))
    const query = useOwnerApplications(status)
    const decide = useDecideOwnerApplication()
    const show = useNoticeStore(state => state.show)
    const [dialog, setDialog] = useState<Dialog | null>(null)
    const [dialogError, setDialogError] = useState<string | null>(null)
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    const total = query.data?.pages[0]?.data.totalElements

    const close = () => {
        setDialog(null)
        setDialogError(null)
    }
    const fail = (error: unknown) => {
        setDialogError(ownerAdminErrorMessage(error))
        void query.refetch()
    }
    const confirm = (reason?: string) => {
        if (!dialog || decide.isPending) return
        const approve = dialog.kind === 'approve'
        decide.mutate(
            {
                id: dialog.item.id,
                approve,
                reason: approve ? undefined : reason
            },
            {
                onSuccess: () => {
                    close()
                    show(approve ? '가게를 승인했어요.' : '신청을 거절했어요.')
                },
                onError: fail
            }
        )
    }

    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            <TabHeader
                tabs={STATUSES.map(key => ({
                    key,
                    label: OWNER_APPLICATION_STATUS_LABEL[key]
                }))}
                activeTab={status}
                onTabChange={key =>
                    setParams({ status: key }, { replace: true })
                }
                ariaLabel="가게 신청 상태"
            />
            <div className="flex items-center justify-between gap-8 px-20 py-8">
                <span className="text-caption-medium text-gray-5">
                    {status === 'PENDING'
                        ? '등록증 사진과 전화로 확인한 뒤 승인해 주세요'
                        : '결정한 신청이에요'}
                </span>
                <Link
                    to="/admin/owner-news"
                    className="text-body2-semibold text-gray-6 flex min-h-44 shrink-0 items-center underline">
                    가게 소식
                </Link>
            </div>
            {query.isLoading ? (
                <LoadingText text="가게 신청을 불러오는 중…" />
            ) : isAdminForbidden(query.error) ? (
                <AdminForbidden />
            ) : query.isError && !query.data ? (
                <LoadError
                    text="가게 신청을 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title={
                        status === 'PENDING'
                            ? '확인할 가게 신청이 없어요.'
                            : `${OWNER_APPLICATION_STATUS_LABEL[status]}한 신청이 없어요.`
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
                        aria-label={`${OWNER_APPLICATION_STATUS_LABEL[status]} 가게 신청 목록`}>
                        {items.map(item => (
                            <li key={item.id}>
                                <ApplicationCard
                                    item={item}
                                    onApprove={() =>
                                        setDialog({ kind: 'approve', item })
                                    }
                                    onReject={() =>
                                        setDialog({ kind: 'reject', item })
                                    }
                                />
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
            {dialog?.kind === 'approve' && (
                <ConfirmDialog
                    title={`${dialog.item.merchant.name} 승인할까요?`}
                    description="승인하면 신청한 회원이 사장님 웹에서 소식을 올리고 쿠폰을 처리할 수 있어요."
                    confirmText={decide.isPending ? '처리하는 중…' : '승인하기'}
                    pending={decide.isPending}
                    error={dialogError}
                    onConfirm={() => confirm()}
                    onClose={close}
                />
            )}
            {dialog?.kind === 'reject' && (
                <ReasonDialog
                    title={`${dialog.item.merchant.name} 신청을 거절할까요?`}
                    description="거절 사유는 사장님 웹에 그대로 보여요. 다시 신청할 수 있어요."
                    confirmText="거절하기"
                    danger
                    required
                    pending={decide.isPending}
                    error={dialogError}
                    onConfirm={reason => confirm(reason)}
                    onClose={close}
                />
            )}
        </div>
    )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex gap-12">
            <dt className="text-body2-medium text-gray-5 w-80 shrink-0">
                {label}
            </dt>
            <dd className="text-body2-medium text-gray-7 min-w-0 break-words">
                {children}
            </dd>
        </div>
    )
}

export function ApplicationCard({
    item,
    onApprove,
    onReject
}: {
    item: AdminOwnerApplication
    onApprove: () => void
    onReject: () => void
}) {
    const kakao = kakaoPlaceLink(item.merchant.kakaoPlaceUrl)
    return (
        <article
            aria-label={`${item.merchant.name} 신청`}
            className="border-gray-2 flex flex-col gap-12 border-b px-20 py-16">
            <div className="flex items-center justify-between gap-8">
                <h2 className="text-body1-semibold break-words text-black">
                    {item.merchant.name}
                </h2>
                <span className="text-caption-medium bg-gray-1 text-gray-7 shrink-0 rounded-full px-8 py-4">
                    {/* 배지만 지금 가게 상태다. 옛 신청 카드에서 신청 당시 상태로 읽히지 않게 '지금'을 붙인다 */}
                    지금 {MERCHANT_STATUS_LABEL[item.merchant.status]}
                </span>
            </div>
            {/* 이름·주소·전화는 이 신청을 낼 때 적은 값이다(TimeToEat #819). 재신청으로 가게 값이 바뀌어도 옛 신청은 그대로 보인다 */}
            <p className="text-caption-regular text-gray-5 -mt-8">
                신청 때 적은 가게 정보예요
            </p>
            <dl className="flex flex-col gap-6">
                <Row label="신청 회원">
                    {item.memberName ?? '알 수 없음'} (#{item.memberId})
                </Row>
                <Row label="주소">{item.merchant.address ?? '-'}</Row>
                <Row label="전화">{item.merchant.phone ?? '-'}</Row>
                <Row label="사업자번호">
                    끝 4자리 {item.businessNumberLast4}
                    {item.sameBusinessCount > 0 &&
                        ` · 같은 번호 신청 ${item.sameBusinessCount}건`}
                </Row>
                <Row label="국세청">
                    {BUSINESS_STATUS_LABEL[item.businessStatus]}
                </Row>
                <Row label="신청일">
                    {formatReportDate(item.createdAt)}
                    {item.decidedAt &&
                        ` · ${formatReportDate(item.decidedAt)} ${OWNER_APPLICATION_STATUS_LABEL[item.status]}`}
                </Row>
                {item.decisionReason && (
                    <Row label="거절 사유">{item.decisionReason}</Row>
                )}
            </dl>
            <div className="flex flex-wrap gap-12">
                {item.hasCertificate && !item.certificatePurged ? (
                    <CertificateViewer applicationId={item.id} />
                ) : (
                    <span className="text-body2-medium text-gray-5 flex min-h-44 items-center">
                        {item.certificatePurged
                            ? '등록증 사진은 보관 기간이 지나 지웠어요'
                            : '등록증 사진이 없어요'}
                    </span>
                )}
                {kakao && (
                    <a
                        href={kakao}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-body2-semibold text-gray-6 flex min-h-44 items-center underline">
                        카카오맵에서 보기
                        <span className="sr-only">(새 창)</span>
                    </a>
                )}
            </div>
            {item.status === 'PENDING' && (
                <div className="grid grid-cols-2 gap-8">
                    <button
                        type="button"
                        onClick={onReject}
                        className={buttonClass({ color: 'weak', size: 'md' })}>
                        거절
                    </button>
                    <button
                        type="button"
                        onClick={onApprove}
                        className={buttonClass({ color: 'dark', size: 'md' })}>
                        승인
                    </button>
                </div>
            )}
        </article>
    )
}

// 등록증은 공개 주소가 없다. 누를 때 5분짜리 주소를 받아 이 자리에 보인다(C-QA10).
// 새 창으로 열면 주소가 방문 기록·다른 탭에 남고, 비동기 뒤 새 창은 팝업 차단에 걸리기 쉬워 같은 화면에 그린다.
const CERT_ERROR: Record<string, string> = {
    OWNER_CERTIFICATE_GONE: '등록증 사진은 보관 기간이 지나 지웠어요.',
    OWNER_CERTIFICATE_UNAVAILABLE:
        '등록증 사진을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'
}

export function CertificateViewer({
    applicationId
}: {
    applicationId: number
}) {
    const [state, setState] = useState<
        | { kind: 'idle' }
        | { kind: 'loading' }
        | { kind: 'shown'; url: string; minutes: number }
        | { kind: 'error'; text: string }
    >({ kind: 'idle' })
    const open = async () => {
        setState({ kind: 'loading' })
        try {
            const { url, expiresIn } = await getOwnerCertificate(applicationId)
            setState({
                kind: 'shown',
                url,
                minutes: Math.max(1, Math.round(expiresIn / 60))
            })
        } catch (e) {
            const code = apiErrorOf(e).code
            setState({
                kind: 'error',
                text:
                    (code && CERT_ERROR[code]) ??
                    '등록증 사진을 불러오지 못했어요. 잠시 뒤 다시 눌러 주세요.'
            })
        }
    }
    if (state.kind === 'shown')
        return (
            <figure className="flex w-full flex-col gap-8">
                <img
                    src={state.url}
                    alt="사업자등록증 사진"
                    referrerPolicy="no-referrer"
                    className="rounded-8 bg-gray-1 max-h-480 w-full object-contain"
                    onError={() =>
                        setState({
                            kind: 'error',
                            text: '볼 수 있는 시간이 지났어요. 다시 눌러 주세요.'
                        })
                    }
                />
                <figcaption className="text-caption-medium text-gray-5 flex items-center justify-between gap-8">
                    <span>
                        {state.minutes}분 동안 볼 수 있어요. 열어 본 기록이
                        남아요.
                    </span>
                    <button
                        type="button"
                        onClick={() => setState({ kind: 'idle' })}
                        className="text-body2-semibold text-gray-6 min-h-44 underline">
                        닫기
                    </button>
                </figcaption>
            </figure>
        )
    return (
        <div className="flex flex-col">
            <button
                type="button"
                disabled={state.kind === 'loading'}
                onClick={() => void open()}
                className="text-body2-semibold text-gray-6 flex min-h-44 items-center underline">
                {state.kind === 'loading'
                    ? '등록증 사진 여는 중…'
                    : '등록증 사진 보기'}
            </button>
            {state.kind === 'error' && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {state.text}
                </p>
            )}
        </div>
    )
}
