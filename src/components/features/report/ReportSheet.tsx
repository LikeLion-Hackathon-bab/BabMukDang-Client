import { useId, useState, type FormEvent } from 'react'

import { SheetDialog } from '@/components/shared/SheetDialog'
import type {
    ReportReason,
    ReportRequest,
    ReportTargetType
} from '@/apis/report'
import { useCreateReport } from '@/query/reportQuery'
import {
    MEETING_REPORT_REASONS,
    REPORT_DETAIL_MAX,
    REPORT_REASONS,
    REPORT_TARGET_LABEL,
    reportErrorMessage
} from '@/lib/reportCopy'
import { apiErrorOf } from '@/lib/serverCopy'
// 글자 묶음 클래스(text-body1-semibold 등)를 색 클래스와 같이 쓰므로 tailwind-merge 대신 clsx 로 잇는다
import { clsx as cn } from 'clsx'

export interface ReportTarget {
    type: ReportTargetType
    id: number
    // 밥약에서 만난 사람이면 노쇼·만남 중 행동·미성년자 의심 사유를 앞에 보인다(E-06)
    context?: 'meeting'
}

// 신고 시트: 사유 하나를 고르고(기타면 내용 필수) 보낸다. 성공하면 onReported 뒤 닫는다.
export function ReportSheet({
    target,
    onClose,
    onReported
}: {
    target: ReportTarget
    onClose: () => void
    onReported: () => void
}) {
    const [reason, setReason] = useState<ReportReason | null>(null)
    const [detail, setDetail] = useState('')
    const [error, setError] = useState<string | null>(null)
    const { mutate, isPending } = useCreateReport()
    const detailId = useId()
    const countId = useId()
    const errorId = useId()
    const detailRequired = reason === 'ETC'
    const trimmed = detail.trim()
    const canSubmit =
        reason !== null && (!detailRequired || trimmed.length > 0) && !isPending

    const submit = (e: FormEvent) => {
        e.preventDefault()
        if (!reason) {
            setError('신고 사유를 골라 주세요.')
            return
        }
        if (detailRequired && !trimmed) {
            setError('기타를 고르면 신고 내용을 적어 주세요.')
            return
        }
        if (isPending) return
        setError(null)
        const done = {
            onSuccess: () => {
                onReported()
                onClose()
            }
        }
        mutate(
            {
                targetType: target.type,
                targetId: target.id,
                reason,
                detail: trimmed || undefined
            },
            {
                ...done,
                onError: err => {
                    // 옛 서버는 밥약 사유(노쇼 등)를 몰라 400으로 거절한다. 신고가 사라지지 않게
                    // 기타 사유로 고른 사유 이름을 내용에 적어 한 번 더 보낸다(E-06)
                    const fallback = oldServerFallback(err, reason, trimmed)
                    if (!fallback) return setError(reportErrorMessage(err))
                    mutate(
                        {
                            targetType: target.type,
                            targetId: target.id,
                            ...fallback
                        },
                        {
                            ...done,
                            onError: again =>
                                setError(reportErrorMessage(again))
                        }
                    )
                }
            }
        )
    }

    return (
        <SheetDialog
            title={
                target.context === 'meeting'
                    ? '함께한 사람 신고하기'
                    : `${REPORT_TARGET_LABEL[target.type]} 신고하기`
            }
            description="신고한 내용은 상대에게 알리지 않아요."
            onClose={onClose}
            closeLabel="신고 닫기">
            <form
                onSubmit={submit}
                noValidate
                className="flex flex-col gap-16">
                <fieldset className="flex flex-col">
                    <legend className="text-caption-medium text-gray-6 mb-4">
                        신고 사유
                    </legend>
                    {(target.context === 'meeting'
                        ? [...MEETING_REPORT_REASONS, ...REPORT_REASONS]
                        : REPORT_REASONS
                    ).map(item => {
                        const checked = reason === item.value
                        return (
                            <label
                                key={item.value}
                                className="border-gray-2 flex min-h-48 cursor-pointer items-center gap-12 border-b last:border-b-0">
                                <input
                                    type="radio"
                                    name="report-reason"
                                    value={item.value}
                                    checked={checked}
                                    onChange={() => {
                                        setReason(item.value)
                                        setError(null)
                                    }}
                                    className="accent-primary-main size-20 shrink-0"
                                />
                                <span
                                    className={cn(
                                        'text-body1-medium',
                                        checked ? 'text-black' : 'text-gray-7'
                                    )}>
                                    {item.label}
                                </span>
                            </label>
                        )
                    })}
                </fieldset>
                <div className="flex flex-col gap-8">
                    <label
                        htmlFor={detailId}
                        className="text-caption-medium text-gray-6">
                        {detailRequired
                            ? '신고 내용(꼭 적어 주세요)'
                            : '신고 내용(선택)'}
                    </label>
                    <textarea
                        id={detailId}
                        value={detail}
                        maxLength={REPORT_DETAIL_MAX}
                        rows={3}
                        required={detailRequired}
                        aria-required={detailRequired}
                        aria-invalid={
                            Boolean(error) && detailRequired && !trimmed
                        }
                        aria-describedby={`${countId}${error ? ` ${errorId}` : ''}`}
                        placeholder="어떤 점이 문제인지 알려 주세요."
                        onChange={e => {
                            setDetail(
                                e.target.value.slice(0, REPORT_DETAIL_MAX)
                            )
                            setError(null)
                        }}
                        className="rounded-8 border-gray-2 text-body1-medium placeholder:text-gray-4 resize-none scroll-mb-80 border px-12 py-12"
                    />
                    <span
                        id={countId}
                        className="text-caption-regular text-gray-5 self-end">
                        {detail.length}/{REPORT_DETAIL_MAX}
                    </span>
                </div>
                {error && (
                    <p
                        id={errorId}
                        role="alert"
                        className="text-caption-medium text-primary-700">
                        {error}
                    </p>
                )}
                {/* 키보드가 떠서 시트가 줄면 시트 안이 스크롤된다. 그때도 보내기 버튼이 보이게 아래에 붙인다.
                    입력칸은 scroll-mb 로 이 줄 위까지 스크롤된다(C-MB8) */}
                <div className="sticky bottom-0 -mt-8 flex gap-8 bg-white pt-8">
                    <button
                        type="button"
                        onClick={onClose}
                        className="bg-gray-1 text-body1-semibold text-gray-7 min-h-48 flex-1 rounded-full">
                        취소
                    </button>
                    <button
                        type="submit"
                        aria-disabled={!canSubmit}
                        className={cn(
                            'bg-primary-700 text-body1-semibold min-h-48 flex-1 rounded-full text-white',
                            !canSubmit && 'opacity-50'
                        )}>
                        {isPending ? '보내는 중…' : '신고하기'}
                    </button>
                </div>
            </form>
        </SheetDialog>
    )
}

// 밥약 사유를 모르는 옛 서버의 400(사유 해석 실패)이면 기타 + 사유 이름으로 바꾼 본문. 아니면 null
function oldServerFallback(
    error: unknown,
    reason: ReportReason,
    detail: string
): Pick<ReportRequest, 'reason' | 'detail'> | null {
    const label = MEETING_REPORT_REASONS.find(r => r.value === reason)?.label
    if (!label) return null
    const { status, code } = apiErrorOf(error)
    if (status !== 400 || code?.startsWith('REPORT_')) return null
    return {
        reason: 'ETC',
        detail: (detail ? `${label}: ${detail}` : label).slice(
            0,
            REPORT_DETAIL_MAX
        )
    }
}
