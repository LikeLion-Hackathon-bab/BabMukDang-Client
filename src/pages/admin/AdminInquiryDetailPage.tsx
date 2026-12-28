import { useEffect, useId, useState } from 'react'
import { Link, useParams } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { useAdminInquiry, useAnswerInquiry } from '@/query/adminQuery'
import { INQUIRY_ANSWER_MAX, type AdminInquiryDetail } from '@/apis/admin'
import { INQUIRY_STATUS_LABEL, inquiryCategoryLabel } from '@/apis/inquiry'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { buttonClass } from '@/components/shared/buttonStyle'
import { formatReportDate } from '@/lib/reportCopy'
import {
    INQUIRY_API_MISSING,
    inquiryAnswerErrorMessage,
    isAdminForbidden,
    isInquiryApiMissing
} from '@/lib/adminCopy'
import { EmptyState } from '@/components/shared/EmptyState'
import { charCount } from '@/pages/settings/inquiryForm'
import { apiErrorOf } from '@/lib/serverCopy'
import { useNoticeStore } from '@/store/noticeStore'
import { AdminForbidden, AdminGate } from './AdminGate'

// /admin/inquiries/:id: 문의 내용을 보고 답을 적는다(TimeToEat #826). 처음 답하면 회원에게 알림이 간다
export function AdminInquiryDetailPage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('문의 답변')
        return () => resetHeader()
    }, [])
    const { id } = useParams()
    return (
        <AdminGate>
            <InquiryDetail id={Number(id)} />
        </AdminGate>
    )
}

export function InquiryDetail({ id }: { id: number }) {
    const query = useAdminInquiry(id)
    const inquiry = query.data?.data
    if (query.isLoading) return <LoadingText text="문의를 불러오는 중…" />
    if (isAdminForbidden(query.error)) return <AdminForbidden />
    // 옛 서버는 상세 주소도 404 라 목록과 같은 안내를 보인다
    if (isInquiryApiMissing(query.error))
        return (
            <EmptyState
                className="py-60"
                action={{ to: '/admin/inquiries', label: '문의 목록으로' }}
                title={INQUIRY_API_MISSING.title}
                description={INQUIRY_API_MISSING.description}
            />
        )
    if (apiErrorOf(query.error).code === 'INQUIRY_NOT_FOUND')
        return (
            <EmptyState
                className="py-60"
                action={{ to: '/admin/inquiries', label: '문의 목록으로' }}
                title="문의를 찾을 수 없어요."
                description="회원이 탈퇴해 문의가 지워졌을 수 있어요."
            />
        )
    if (!inquiry)
        return (
            <LoadError
                text="문의를 불러오지 못했어요."
                onRetry={() => query.refetch()}
            />
        )
    return (
        <div className="flex flex-col gap-16 pb-40">
            <section className="rounded-12 flex flex-col gap-8 bg-white p-16">
                <h2 className="text-body1-semibold break-words text-black">
                    {inquiry.title}
                </h2>
                <p className="text-caption-regular text-gray-6">
                    {inquiryCategoryLabel(inquiry.category)}
                    {' · '}
                    {inquiry.memberName ?? '알 수 없음'}
                    {' · '}
                    {formatReportDate(inquiry.createdAt)}
                    {' · '}
                    {INQUIRY_STATUS_LABEL[inquiry.status]}
                </p>
                <p className="text-body2-medium text-gray-8 break-words whitespace-pre-line">
                    {inquiry.content}
                </p>
                {(inquiry.replyEmail || inquiry.appVersion) && (
                    <p className="text-caption-regular text-gray-6 break-all">
                        {inquiry.replyEmail &&
                            `답장 메일 ${inquiry.replyEmail}`}
                        {inquiry.replyEmail && inquiry.appVersion && ' · '}
                        {inquiry.appVersion && `앱 ${inquiry.appVersion}`}
                    </p>
                )}
            </section>
            {/* 서버가 저장한 답이 바뀌면 입력칸을 그 값으로 다시 연다 */}
            <AnswerForm
                key={inquiry.answer ?? ''}
                inquiry={inquiry}
            />
            <Link
                to={`/admin/inquiries?status=${inquiry.status}`}
                className="text-body2-semibold text-gray-6 flex min-h-44 items-center self-center underline">
                문의 목록으로
            </Link>
        </div>
    )
}

function AnswerForm({ inquiry }: { inquiry: AdminInquiryDetail }) {
    const answered = inquiry.status === 'ANSWERED'
    const [text, setText] = useState(inquiry.answer ?? '')
    const [localError, setLocalError] = useState<string | null>(null)
    const save = useAnswerInquiry(inquiry.id)
    const show = useNoticeStore(state => state.show)
    const id = useId()
    const count = charCount(text)
    const error =
        localError ??
        (save.error ? inquiryAnswerErrorMessage(save.error) : null)
    // 입력칸 탓인 오류만 칸을 틀렸다고 알린다(연결·권한 오류는 아님)
    const fieldInvalid =
        !!localError || apiErrorOf(save.error).code === 'INVALID_INQUIRY_ANSWER'
    const submit = () => {
        if (count === 0 || count > INQUIRY_ANSWER_MAX) {
            setLocalError('답변은 1자 이상 2000자 이하로 적어 주세요.')
            return
        }
        setLocalError(null)
        save.mutate(text.trim(), {
            onSuccess: () =>
                show(
                    answered
                        ? '답변을 고쳤어요.'
                        : '답변을 보냈어요. 회원에게 알림이 가요.'
                )
        })
    }
    return (
        <section className="rounded-12 flex flex-col gap-8 bg-white p-16">
            <label
                htmlFor={`${id}-answer`}
                className="text-body1-semibold text-black">
                {answered ? '보낸 답변' : '답변'}
            </label>
            {answered && (
                <p
                    id={`${id}-hint`}
                    className="text-caption-regular text-gray-6">
                    {formatReportDate(inquiry.answeredAt)}에 보냈어요. 고쳐도
                    알림은 다시 가지 않아요.
                </p>
            )}
            <textarea
                id={`${id}-answer`}
                value={text}
                rows={8}
                maxLength={INQUIRY_ANSWER_MAX * 2}
                placeholder="회원이 내 문의 상세에서 이 답을 봐요."
                onChange={e => {
                    setText(e.target.value)
                    setLocalError(null)
                }}
                aria-invalid={fieldInvalid}
                aria-describedby={
                    [
                        answered ? `${id}-hint` : null,
                        `${id}-count`,
                        error ? `${id}-error` : null
                    ]
                        .filter(Boolean)
                        .join(' ') || undefined
                }
                className="rounded-12 border-gray-2 text-body1-medium w-full min-w-0 resize-y border bg-white px-12 py-12 text-black"
            />
            <p
                id={`${id}-count`}
                className="text-caption-regular text-gray-5 self-end">
                {count}/{INQUIRY_ANSWER_MAX}
            </p>
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {error}
                </p>
            )}
            <button
                type="button"
                disabled={save.isPending}
                onClick={submit}
                className={buttonClass({ size: 'md' })}>
                {save.isPending
                    ? '보내는 중…'
                    : answered
                      ? '답변 고치기'
                      : '답변 보내기'}
            </button>
        </section>
    )
}
