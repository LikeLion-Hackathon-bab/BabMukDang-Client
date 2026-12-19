import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import {
    useHideOwnerNews,
    useOwnerNewsAdmin,
    useSetMerchantSuspended
} from '@/query/adminOwnerQuery'
import type { AdminOwnerNews, OwnerNewsStatus } from '@/apis/adminOwner'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { EmptyState } from '@/components/shared/EmptyState'
import { TabHeader } from '@/components/shared/TabHeader'
import { buttonClass } from '@/components/shared/buttonStyle'
import { formatReportDate } from '@/lib/reportCopy'
import { isAdminForbidden } from '@/lib/adminCopy'
import {
    MERCHANT_STATUS_LABEL,
    OWNER_NEWS_KIND_LABEL,
    OWNER_NEWS_STATUS_LABEL,
    ownerAdminErrorMessage
} from '@/lib/ownerAdminCopy'
import { useNoticeStore } from '@/store/noticeStore'
import { AdminForbidden, AdminGate } from './AdminGate'
import { ReasonDialog } from './ReasonDialog'

const STATUSES: OwnerNewsStatus[] = ['POSTED', 'HIDDEN', 'DELETED']

function readStatus(value: string | null): OwnerNewsStatus {
    return STATUSES.includes(value as OwnerNewsStatus)
        ? (value as OwnerNewsStatus)
        : 'POSTED'
}

// /admin/owner-news?status=POSTED|HIDDEN|DELETED. 사장님 소식 내리기·가게 정지(C-OW2)
export function AdminOwnerNewsPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('가게 소식')
        return () => resetHeader()
    }, [])
    return (
        <AdminGate>
            <NewsList />
        </AdminGate>
    )
}

type Dialog =
    | { kind: 'hide'; item: AdminOwnerNews }
    | { kind: 'suspend' | 'activate'; item: AdminOwnerNews }

function NewsList() {
    const [params, setParams] = useSearchParams()
    const status = readStatus(params.get('status'))
    const query = useOwnerNewsAdmin(status)
    const hide = useHideOwnerNews()
    const merchant = useSetMerchantSuspended()
    const show = useNoticeStore(state => state.show)
    const [dialog, setDialog] = useState<Dialog | null>(null)
    const [dialogError, setDialogError] = useState<string | null>(null)
    const items = query.data?.pages.flatMap(page => page.data.content) ?? []
    const total = query.data?.pages[0]?.data.totalElements
    const pending = hide.isPending || merchant.isPending

    const close = () => {
        setDialog(null)
        setDialogError(null)
    }
    const fail = (error: unknown) => {
        setDialogError(ownerAdminErrorMessage(error))
        void query.refetch()
    }
    const confirm = (reason: string) => {
        if (!dialog || pending) return
        const item = dialog.item
        if (dialog.kind === 'hide') {
            hide.mutate(
                { id: item.id, reason },
                {
                    onSuccess: () => {
                        close()
                        show('소식을 내렸어요.')
                    },
                    onError: fail
                }
            )
            return
        }
        const suspend = dialog.kind === 'suspend'
        merchant.mutate(
            { merchantId: item.merchantId, suspend, reason },
            {
                onSuccess: () => {
                    close()
                    show(
                        suspend
                            ? `${item.merchantName} 가게를 정지했어요.`
                            : `${item.merchantName} 가게 정지를 풀었어요.`
                    )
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
                    label: OWNER_NEWS_STATUS_LABEL[key]
                }))}
                activeTab={status}
                onTabChange={key =>
                    setParams({ status: key }, { replace: true })
                }
                ariaLabel="가게 소식 상태"
            />
            <div className="flex items-center justify-between gap-8 px-20 py-8">
                <span className="text-caption-medium text-gray-5">
                    올리면 바로 보여요. 문제 있는 소식은 내려 주세요
                </span>
                <Link
                    to="/admin/owner-applications"
                    className="text-body2-semibold text-gray-6 flex min-h-44 shrink-0 items-center underline">
                    가게 신청
                </Link>
            </div>
            {query.isLoading ? (
                <LoadingText text="가게 소식을 불러오는 중…" />
            ) : isAdminForbidden(query.error) ? (
                <AdminForbidden />
            ) : query.isError && !query.data ? (
                <LoadError
                    text="가게 소식을 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : items.length === 0 ? (
                <EmptyState
                    className="px-20 py-60"
                    title={`${OWNER_NEWS_STATUS_LABEL[status]} 가게 소식이 없어요.`}
                />
            ) : (
                <>
                    {total !== undefined && (
                        <p className="text-caption-medium text-gray-5 px-20 pb-4">
                            {total}건
                        </p>
                    )}
                    <ul
                        aria-label={`${OWNER_NEWS_STATUS_LABEL[status]} 가게 소식 목록`}>
                        {items.map(item => (
                            <li key={item.id}>
                                <NewsCard
                                    item={item}
                                    onHide={() =>
                                        setDialog({ kind: 'hide', item })
                                    }
                                    onMerchant={kind =>
                                        setDialog({ kind, item })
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
            {dialog && (
                <ReasonDialog
                    key={`${dialog.kind}-${dialog.item.id}`}
                    title={
                        dialog.kind === 'hide'
                            ? '이 소식을 내릴까요?'
                            : dialog.kind === 'suspend'
                              ? `${dialog.item.merchantName} 가게를 정지할까요?`
                              : `${dialog.item.merchantName} 가게 정지를 풀까요?`
                    }
                    description={
                        dialog.kind === 'hide'
                            ? '사용자 앱에서 바로 빠지고, 사장님 웹에 내린 이유가 보여요.'
                            : dialog.kind === 'suspend'
                              ? '정지하면 이 가게 소식이 모두 빠지고, 사장님 웹과 쿠폰 처리가 막혀요.'
                              : '정지를 풀면 사장님 웹과 쿠폰 처리를 다시 쓸 수 있어요.'
                    }
                    confirmText={
                        dialog.kind === 'hide'
                            ? '내리기'
                            : dialog.kind === 'suspend'
                              ? '정지하기'
                              : '정지 풀기'
                    }
                    danger={dialog.kind !== 'activate'}
                    required
                    pending={pending}
                    error={dialogError}
                    onConfirm={confirm}
                    onClose={close}
                />
            )}
        </div>
    )
}

export function NewsCard({
    item,
    onHide,
    onMerchant
}: {
    item: AdminOwnerNews
    onHide: () => void
    onMerchant: (kind: 'suspend' | 'activate') => void
}) {
    const suspended = item.merchantStatus === 'SUSPENDED'
    return (
        <article
            aria-label={item.title}
            className="border-gray-2 flex flex-col gap-8 border-b px-20 py-16">
            <div className="flex items-center justify-between gap-8">
                <span className="text-caption-medium text-gray-7 min-w-0 break-keep">
                    {item.merchantName}
                    <span className="text-gray-4">{' · '}</span>
                    {MERCHANT_STATUS_LABEL[item.merchantStatus]}
                </span>
                <span className="text-caption-medium bg-gray-1 text-gray-7 shrink-0 rounded-full px-8 py-4">
                    {OWNER_NEWS_KIND_LABEL[item.kind]}
                </span>
            </div>
            <h2 className="text-body1-semibold break-words text-black">
                {item.title}
            </h2>
            <p className="text-body2-medium text-gray-7 break-words whitespace-pre-line">
                {item.body}
            </p>
            {item.imageUrl && (
                <img
                    loading="lazy"
                    src={item.imageUrl}
                    alt="가게 소식 사진"
                    className="rounded-12 bg-gray-2 aspect-square w-full max-w-240 object-cover"
                />
            )}
            <span className="text-caption-regular text-gray-5">
                #{item.id} · {formatReportDate(item.startAt)} ~{' '}
                {formatReportDate(item.endAt)} · 작성 회원 #{item.authorId}
            </span>
            {item.hiddenReason && (
                <p className="text-body2-medium text-gray-6">
                    내린 이유: {item.hiddenReason}
                </p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-8">
                {item.status === 'POSTED' ? (
                    <button
                        type="button"
                        onClick={onHide}
                        className={buttonClass({ color: 'dark', size: 'md' })}>
                        내리기
                    </button>
                ) : (
                    <span />
                )}
                {suspended ? (
                    <button
                        type="button"
                        onClick={() => onMerchant('activate')}
                        className={buttonClass({ color: 'weak', size: 'md' })}>
                        가게 정지 풀기
                    </button>
                ) : item.merchantStatus === 'APPROVED' ? (
                    <button
                        type="button"
                        onClick={() => onMerchant('suspend')}
                        className={buttonClass({ color: 'weak', size: 'md' })}>
                        가게 정지
                    </button>
                ) : null}
            </div>
        </article>
    )
}
