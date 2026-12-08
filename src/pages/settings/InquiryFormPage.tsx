import { useRef, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import {
    createInquiry,
    INQUIRY_CATEGORIES,
    type InquiryCategory
} from '@/apis/inquiry'
import { apiErrorOf } from '@/lib/serverCopy'
import { appVersionLabel } from '@/lib/appVersion'
import { newIdempotencyKey } from '@/lib/idempotencyKey'
import {
    appealDraft,
    charCount,
    CONTENT_MAX,
    EMAIL_MAX,
    inquiryErrors,
    parseAppeal,
    TITLE_MAX,
    type InquiryDraft,
    type InquiryField
} from './inquiryForm'
import { useSubScreen } from './useSubScreen'
import { buttonClass } from '@/components/shared/buttonStyle'
import { isSubmitEnter } from '@/lib/imeEnter'

export const INQUIRY_SENT_NOTICE =
    '문의를 보냈어요. 답변이 오면 내 문의 내역에서 볼 수 있어요.'

const fieldClass =
    'rounded-12 border-gray-2 text-body1-medium w-full min-w-0 border bg-white px-12 text-black'
const labelClass = 'text-body1-semibold text-black'

export function sendErrorCopy(error: unknown): string {
    const { status, code } = apiErrorOf(error)
    if (status === 429 || code === 'INQUIRY_DAILY_LIMIT')
        return '문의는 하루에 5건까지 보낼 수 있어요. 내일 다시 보내 주세요.'
    if (status === 400)
        return '입력한 내용을 다시 확인해 주세요. 제목은 2~60자, 내용은 10~2000자로 적고 메일 주소 형식을 확인해 주세요.'
    if (status === undefined) return '인터넷 연결을 확인한 뒤 다시 보내 주세요.'
    return '문의를 보내지 못했어요. 잠시 후 다시 보내 주세요.'
}

function Counter({
    id,
    length,
    max
}: {
    id: string
    length: number
    max: number
}) {
    return (
        <span
            id={id}
            className="text-caption-regular text-gray-5 self-end">
            {length}/{max}
        </span>
    )
}

function FieldError({ id, message }: { id: string; message?: string }) {
    if (!message) return null
    return (
        <p
            id={id}
            className="text-caption-medium text-primary-700">
            {message}
        </p>
    )
}

export function InquiryFormPage({
    appVersion = appVersionLabel()
}: {
    appVersion?: string
}) {
    useSubScreen('문의하기')
    const navigate = useNavigate()
    const cache = useQueryClient()
    const [params] = useSearchParams()
    // 숨김 알림에서 왔으면 이의 제기로 미리 채운다(E-05). 처음 값과 같으면 나가도 묻지 않는다.
    const [initial] = useState<InquiryDraft>(() => {
        const appeal = parseAppeal(params.get('appeal'))
        return appeal
            ? appealDraft(appeal)
            : {
                  category: '',
                  title: '',
                  content: '',
                  wantsEmail: false,
                  replyEmail: ''
              }
    })
    const isAppeal = initial.category !== ''
    const [draft, setDraft] = useState<InquiryDraft>(initial)
    const [touched, setTouched] = useState(false)
    const [sendError, setSendError] = useState<string | null>(null)
    // 응답을 못 받고 다시 보내도 같은 키로 보내 서버가 한 건으로 본다. 입력이 바뀌면 다른 문의라 새 키를 쓴다.
    const keyRef = useRef<{ key: string; body: string } | null>(null)
    const refs = {
        category: useRef<HTMLSelectElement>(null),
        title: useRef<HTMLInputElement>(null),
        content: useRef<HTMLTextAreaElement>(null),
        replyEmail: useRef<HTMLInputElement>(null)
    }

    // 무엇이든 쓰거나 고르면 나가기 전에 묻는다(DS-16)
    const leaveGuard = useLeaveGuard(
        draft.category !== initial.category ||
            draft.title.trim() !== initial.title.trim() ||
            draft.content.trim() !== initial.content.trim() ||
            Boolean(draft.replyEmail.trim())
    )
    const errors = inquiryErrors(draft)
    const shown = touched ? errors : {}
    const set = <K extends keyof InquiryDraft>(k: K, v: InquiryDraft[K]) =>
        setDraft(d => ({ ...d, [k]: v }))

    const { mutate, isPending } = useMutation({
        mutationFn: () => {
            const body = {
                category: draft.category as InquiryCategory,
                title: draft.title.trim(),
                content: draft.content.trim(),
                replyEmail: draft.wantsEmail
                    ? draft.replyEmail.trim()
                    : undefined,
                appVersion: appVersion || undefined
            }
            const sig = JSON.stringify(body)
            if (keyRef.current?.body !== sig)
                keyRef.current = { key: newIdempotencyKey(), body: sig }
            return createInquiry(body, keyRef.current.key)
        },
        onSuccess: () => {
            cache.invalidateQueries({ queryKey: ['inquiries'] })
            leaveGuard.release()
            navigate('/settings/inquiries', {
                replace: true,
                state: { notice: INQUIRY_SENT_NOTICE }
            })
        },
        onError: e => setSendError(sendErrorCopy(e))
    })

    const submit = (e: FormEvent) => {
        e.preventDefault()
        if (isPending) return
        setTouched(true)
        setSendError(null)
        const first = (
            ['category', 'title', 'content', 'replyEmail'] as InquiryField[]
        ).find(f => errors[f])
        if (first) {
            refs[first].current?.focus()
            return
        }
        mutate()
    }

    const describe = (field: InquiryField, extra?: string) =>
        [extra, shown[field] ? `inquiry-${field}-error` : undefined]
            .filter(Boolean)
            .join(' ') || undefined

    return (
        <form
            noValidate
            onSubmit={submit}
            className="flex flex-col gap-20 pt-8 pb-40">
            {leaveGuard.dialog}
            {isAppeal && (
                <p className="rounded-12 bg-gray-1 text-body2-medium px-16 py-12 text-black">
                    운영자가 다시 확인하고 내 문의 내역으로 답변드려요. 신고한
                    사람은 알려 드리지 않아요.
                </p>
            )}
            <div className="flex flex-col gap-8">
                <label
                    htmlFor="inquiry-category"
                    className={labelClass}>
                    문의 종류
                </label>
                <select
                    id="inquiry-category"
                    ref={refs.category}
                    value={draft.category}
                    onChange={e => set('category', e.target.value)}
                    aria-invalid={!!shown.category}
                    aria-describedby={describe('category')}
                    className={`${fieldClass} min-h-44`}>
                    <option value="">종류를 골라 주세요</option>
                    {INQUIRY_CATEGORIES.map(c => (
                        <option
                            key={c.code}
                            value={c.code}>
                            {c.label}
                        </option>
                    ))}
                </select>
                <FieldError
                    id="inquiry-category-error"
                    message={shown.category}
                />
            </div>

            <div className="flex flex-col gap-8">
                <label
                    htmlFor="inquiry-title"
                    className={labelClass}>
                    제목
                </label>
                <input
                    id="inquiry-title"
                    autoComplete="off"
                    enterKeyHint="next"
                    onKeyDown={e => {
                        // '다음' 키는 form 을 바로 보내지 않고 내용 칸으로 넘어간다(빈 내용 오류가 미리 뜨지 않게)
                        if (!isSubmitEnter(e)) return
                        e.preventDefault()
                        refs.content.current?.focus()
                    }}
                    ref={refs.title}
                    value={draft.title}
                    maxLength={TITLE_MAX * 2}
                    onChange={e => set('title', e.target.value)}
                    aria-invalid={!!shown.title}
                    aria-describedby={describe('title', 'inquiry-title-count')}
                    className={`${fieldClass} min-h-44`}
                />
                <Counter
                    id="inquiry-title-count"
                    length={charCount(draft.title)}
                    max={TITLE_MAX}
                />
                <FieldError
                    id="inquiry-title-error"
                    message={shown.title}
                />
            </div>

            <div className="flex flex-col gap-8">
                <label
                    htmlFor="inquiry-content"
                    className={labelClass}>
                    내용
                </label>
                <textarea
                    id="inquiry-content"
                    ref={refs.content}
                    value={draft.content}
                    maxLength={CONTENT_MAX * 2}
                    rows={8}
                    placeholder="어떤 화면에서 무엇을 하다가 생긴 일인지 적어 주면 빨리 확인할 수 있어요."
                    onChange={e => set('content', e.target.value)}
                    aria-invalid={!!shown.content}
                    aria-describedby={describe(
                        'content',
                        'inquiry-content-count'
                    )}
                    className={`${fieldClass} resize-y py-12`}
                />
                <Counter
                    id="inquiry-content-count"
                    length={charCount(draft.content)}
                    max={CONTENT_MAX}
                />
                <FieldError
                    id="inquiry-content-error"
                    message={shown.content}
                />
            </div>

            <fieldset className="flex flex-col gap-4">
                <legend className={`${labelClass} mb-8`}>답변 받는 곳</legend>
                <label className="text-body2-medium flex min-h-44 items-center gap-12 text-black">
                    <input
                        type="radio"
                        name="inquiry-reply"
                        checked={!draft.wantsEmail}
                        onChange={() => set('wantsEmail', false)}
                        className="accent-primary-main h-20 w-20"
                    />
                    앱의 내 문의 내역에서만 볼게요
                </label>
                <label className="text-body2-medium flex min-h-44 items-center gap-12 text-black">
                    <input
                        type="radio"
                        name="inquiry-reply"
                        checked={draft.wantsEmail}
                        onChange={() => set('wantsEmail', true)}
                        className="accent-primary-main h-20 w-20"
                    />
                    메일로도 받을게요
                </label>
                {draft.wantsEmail && (
                    <div className="mt-4 flex flex-col gap-8">
                        <label
                            htmlFor="inquiry-email"
                            className="text-body2-semibold text-black">
                            답 받을 메일
                        </label>
                        <input
                            id="inquiry-email"
                            ref={refs.replyEmail}
                            type="email"
                            inputMode="email"
                            autoComplete="email"
                            value={draft.replyEmail}
                            maxLength={EMAIL_MAX}
                            onChange={e => set('replyEmail', e.target.value)}
                            aria-invalid={!!shown.replyEmail}
                            aria-describedby={describe('replyEmail')}
                            className={`${fieldClass} min-h-44`}
                        />
                        <FieldError
                            id="inquiry-replyEmail-error"
                            message={shown.replyEmail}
                        />
                    </div>
                )}
            </fieldset>

            {appVersion && (
                <p className="text-caption-regular text-gray-5">
                    앱 버전 {appVersion}이 함께 보내져요.
                </p>
            )}

            {sendError && (
                <p
                    role="alert"
                    className="text-body2-medium text-primary-700">
                    {sendError}
                </p>
            )}

            <button
                type="submit"
                disabled={isPending}
                className={buttonClass({ color: 'primary', size: 'lg' })}>
                {isPending ? '보내는 중…' : '문의 보내기'}
            </button>
        </form>
    )
}
