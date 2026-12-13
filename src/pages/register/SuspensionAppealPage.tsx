import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
    getAppealView,
    obtainAppealToken,
    sendAppeal,
    type SuspensionAppealView
} from '@/apis/suspensionAppeal'
import { buttonClass } from '@/components/shared/buttonStyle'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { clearAppealToken } from '@/lib/appealToken'
import { MEMBER_SUSPENDED_NOTICE } from '@/lib/sessionNotice'
import { KakaoLoginButton } from './StartRegisterPage'
import {
    APPEAL_MAX,
    appealDate,
    appealInputError,
    appealLength,
    appealSendError
} from './suspensionAppealCopy'

const VIEW_KEY = ['suspensionAppeal']

type Loaded =
    | { kind: 'view'; token: string; view: SuspensionAppealView }
    | { kind: 'active' }
    | { kind: 'login' }

async function load(): Promise<Loaded> {
    const got = await obtainAppealToken()
    if (got.kind !== 'token') return got
    try {
        const res = await getAppealView(got.token)
        return { kind: 'view', token: got.token, view: res.data }
    } catch (e) {
        // 토큰 시간이 지났다: 다시 로그인하면 새로 받는다
        if ((e as { response?: { status?: number } }).response?.status === 401)
            return { kind: 'login' }
        throw e
    }
}

// /suspended: 운영 정책으로 정지된 계정 안내와 이의 제기(C-UX14).
// 로그인 없이 연다. 이의 제기는 정지 한 번에 한 번, 운영자가 관리자 화면에서 보고 결과를 알린다.
export function SuspensionAppealPage() {
    const query = useQuery({
        queryKey: VIEW_KEY,
        queryFn: load,
        retry: false,
        staleTime: 0,
        gcTime: 0
    })
    const data = query.data
    return (
        <div className="flex min-h-dvh flex-col gap-24 bg-white pt-48 pb-40">
            <h1 className="text-title1-bold text-black">계정 이용 제한 안내</h1>
            <p className="text-body1-medium text-gray-7 break-keep">
                {MEMBER_SUSPENDED_NOTICE} 잘못된 조치라고 생각하면 아래에서
                이유를 적어 이의 제기를 보내 주세요. 운영자가 확인하고 결과를
                알려 드려요.
            </p>
            {query.isLoading ? (
                <LoadingText text="정지 정보를 불러오는 중…" />
            ) : query.isError || !data ? (
                <LoadError
                    text="정지 정보를 불러오지 못했어요."
                    onRetry={() => query.refetch()}
                />
            ) : data.kind === 'active' ||
              (data.kind === 'view' && !data.view.suspended) ? (
                <Lifted />
            ) : data.kind === 'login' ? (
                <NeedLogin />
            ) : (
                <AppealBody
                    token={data.token}
                    view={data.view}
                />
            )}
            {data?.kind === 'view' && data.view.contactEmail && (
                <p className="text-caption-regular text-gray-6 break-keep">
                    버튼으로 보내기 어렵다면{' '}
                    <a
                        href={`mailto:${data.view.contactEmail}`}
                        className="text-gray-7 inline-flex min-h-44 items-center underline">
                        {data.view.contactEmail}
                    </a>
                    로 메일을 보내 주세요. 카카오 닉네임과 정지된 날짜를 함께
                    적어 주시면 빨리 찾을 수 있어요.
                </p>
            )}
            <Link
                to="/terms/SERVICE"
                className="text-caption-medium text-gray-6 inline-flex min-h-44 items-center self-start underline">
                서비스 이용약관 보기
            </Link>
        </div>
    )
}

function Lifted() {
    useEffect(() => clearAppealToken(), [])
    return (
        <section className="rounded-12 bg-gray-1 flex flex-col gap-12 px-16 py-16">
            <p
                role="status"
                className="text-body1-semibold text-black">
                정지가 풀렸어요. 다시 로그인하면 쓸 수 있어요.
            </p>
            <KakaoLoginButton />
        </section>
    )
}

function NeedLogin() {
    return (
        <section className="rounded-12 bg-gray-1 flex flex-col gap-12 px-16 py-16">
            <p className="text-body2-medium text-gray-7 break-keep">
                본인 확인이 필요해요. 카카오로 다시 로그인하면 이 화면으로
                돌아와 이의 제기를 보낼 수 있어요.
            </p>
            <KakaoLoginButton />
        </section>
    )
}

function AppealBody({
    token,
    view
}: {
    token: string
    view: SuspensionAppealView
}) {
    const since = appealDate(view.suspendedAt)
    return (
        <>
            {since && (
                <p className="text-body2-medium text-gray-6">
                    정지된 날: {since}
                </p>
            )}
            {view.appeal ? (
                <SentAppeal appeal={view.appeal} />
            ) : view.canAppeal ? (
                <AppealForm token={token} />
            ) : null}
        </>
    )
}

function SentAppeal({
    appeal
}: {
    appeal: NonNullable<SuspensionAppealView['appeal']>
}) {
    const rejected = appeal.status === 'REJECTED'
    return (
        <section
            aria-label="보낸 이의 제기"
            className="rounded-12 bg-gray-1 flex flex-col gap-8 px-16 py-16">
            <p
                role="status"
                className="text-body1-semibold text-black">
                {rejected
                    ? '운영자가 확인했고 정지를 유지하기로 했어요.'
                    : '이의 제기를 보냈어요. 운영자가 확인하고 있어요.'}
            </p>
            {rejected && appeal.decisionNote && (
                <p className="text-body2-medium text-gray-7 break-words whitespace-pre-line">
                    운영자 답: {appeal.decisionNote}
                </p>
            )}
            <p className="text-caption-regular text-gray-6">
                {appealDate(appeal.createdAt)}에 보낸 내용
            </p>
            <p className="text-body2-medium text-gray-7 break-words whitespace-pre-line">
                {appeal.reason}
            </p>
            {!rejected && (
                <p className="text-caption-regular text-gray-6 break-keep">
                    정지가 풀리면 앱 알림으로 알려 드려요. 알림을 받지 못해도
                    다시 로그인하면 결과를 볼 수 있어요.
                </p>
            )}
        </section>
    )
}

function AppealForm({ token }: { token: string }) {
    const id = useId()
    const cache = useQueryClient()
    const [text, setText] = useState('')
    const [touched, setTouched] = useState(false)
    const [sendError, setSendError] = useState<string | null>(null)
    const inputError = appealInputError(text)
    const { mutate, isPending } = useMutation({
        mutationFn: () => sendAppeal(token, text.trim()),
        onSuccess: res => {
            cache.setQueryData<Loaded>(VIEW_KEY, {
                kind: 'view',
                token,
                view: res.data
            })
        },
        onError: e => setSendError(appealSendError(e))
    })
    const submit = (e: FormEvent) => {
        e.preventDefault()
        if (isPending) return
        setTouched(true)
        setSendError(null)
        if (inputError) return
        mutate()
    }
    const shownError = (touched && inputError) || sendError
    return (
        <form
            onSubmit={submit}
            noValidate
            className="flex flex-col gap-8">
            <label
                htmlFor={id}
                className="text-body1-semibold text-black">
                이의 제기 이유
            </label>
            <textarea
                id={id}
                value={text}
                rows={6}
                maxLength={APPEAL_MAX + 50}
                aria-invalid={Boolean(touched && inputError)}
                aria-describedby={`${id}-count${shownError ? ` ${id}-error` : ''}`}
                onChange={e => {
                    setText(e.target.value)
                    setSendError(null)
                }}
                placeholder="어떤 점이 잘못됐는지 적어 주세요. 예: 광고 글을 올린 적이 없어요."
                className="rounded-12 border-gray-2 text-body1-medium placeholder:text-gray-4 resize-none border px-12 py-12 text-black"
            />
            <span
                id={`${id}-count`}
                className="text-caption-regular text-gray-5 self-end">
                {appealLength(text)}/{APPEAL_MAX}
            </span>
            {shownError && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {shownError}
                </p>
            )}
            <p className="text-caption-regular text-gray-6 break-keep">
                이번 정지에는 한 번만 보낼 수 있어요.
            </p>
            <button
                type="submit"
                disabled={isPending}
                className={buttonClass({ size: 'lg', off: isPending })}>
                {isPending ? '보내는 중…' : '이의 제기 보내기'}
            </button>
        </form>
    )
}
