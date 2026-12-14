import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useHeader } from '@/hooks/useHeader'
import { buttonClass } from '@/components/shared/buttonStyle'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { useConfirm } from '@/components/shared/useConfirm'
import { cn } from '@/lib/utils'
import {
    createNews,
    deleteNews,
    updateNews,
    type NewsRequest,
    type NewsView
} from '@owner/apis/owner'
import { NewsCard } from '@owner/components/NewsCard'
import { TextArea, TextField } from '@owner/components/Field'
import { PhotoField } from '@owner/components/PhotoField'
import {
    BODY_MAX,
    endOfDayAfter,
    formatPeriod,
    inputToServer,
    NEWS_KINDS,
    serverToInput,
    TITLE_MAX,
    validateNewsForm,
    type NewsForm
} from '@owner/lib/news'
import { ownerErrorCode, ownerErrorMessage } from '@owner/lib/ownerErrors'
import { OWNER_NEWS_KEY, useNewsDetail } from '@owner/query'

export function NewsEditPage() {
    const { id } = useParams()
    const newsId = id && id !== 'new' ? Number(id) : null
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle(newsId ? '소식 고치기' : '소식 쓰기')
    }, [setTitle, newsId])
    const detail = useNewsDetail(newsId)

    if (newsId == null) return <NewsEditor />
    if (Number.isNaN(newsId))
        return (
            <LoadError
                text="찾을 수 없는 소식이에요."
                onRetry={() => history.back()}
            />
        )
    if (detail.isPending) return <LoadingText text="소식을 불러오는 중…" />
    if (detail.isError)
        return (
            <LoadError
                text={ownerErrorMessage(
                    detail.error,
                    '소식을 불러오지 못했어요.'
                )}
                onRetry={() => void detail.refetch()}
            />
        )
    // 최신 내용을 다시 불러오면(version 이 바뀌면) 입력 칸도 새로 채운다
    return (
        <NewsEditor
            key={`${detail.data.id}-${detail.data.version}`}
            news={detail.data}
            onReload={() => void detail.refetch()}
        />
    )
}

function initialForm(news: NewsView | undefined, now: Date): NewsForm {
    if (news)
        return {
            kind: news.kind,
            title: news.title,
            body: news.body,
            imageUrl: news.imageUrl,
            startAt: serverToInput(news.startAt),
            endAt: serverToInput(news.endAt)
        }
    return {
        kind: '',
        title: '',
        body: '',
        imageUrl: null,
        startAt: '',
        endAt: endOfDayAfter(7, now)
    }
}

const PERIOD_PRESETS = [
    { label: '오늘까지', days: 0 },
    { label: '1주', days: 7 },
    { label: '2주', days: 14 },
    { label: '30일', days: 30 }
]

export function NewsEditor({
    news,
    onReload,
    now = new Date()
}: {
    news?: NewsView
    onReload?: () => void
    now?: Date
}) {
    const navigate = useNavigate()
    const cache = useQueryClient()
    const { ask, dialog } = useConfirm()
    const [form, setForm] = useState<NewsForm>(() => initialForm(news, now))
    const [submitted, setSubmitted] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [serverError, setServerError] = useState('')
    const [conflict, setConflict] = useState(false)
    const hidden = news?.status === 'HIDDEN'
    const errors = validateNewsForm(form, now)
    const ok = Object.keys(errors).length === 0
    const show = (k: keyof NewsForm) => (submitted ? errors[k] : undefined)

    const done = () => {
        void cache.invalidateQueries({ queryKey: OWNER_NEWS_KEY })
        navigate('/', { replace: true })
    }
    const fail = (e: unknown) => {
        const code = ownerErrorCode(e)
        setConflict(code === 'OWNER_NEWS_CONFLICT')
        setServerError(
            ownerErrorMessage(
                e,
                '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
        )
    }
    const save = useMutation({
        mutationFn: (body: NewsRequest) =>
            news
                ? updateNews(news.id, { ...body, version: news.version })
                : createNews(body),
        onSuccess: done,
        onError: fail
    })
    const remove = useMutation({
        mutationFn: () => deleteNews(news!.id, news!.version),
        onSuccess: done,
        onError: fail
    })

    const set =
        <K extends keyof NewsForm>(key: K) =>
        (v: NewsForm[K]) =>
            setForm(f => ({ ...f, [key]: v }))

    const submit = (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitted(true)
        setServerError('')
        setConflict(false)
        if (!ok || uploading || !form.kind) return
        save.mutate({
            kind: form.kind,
            title: form.title.trim(),
            body: form.body.trim(),
            imageUrl: form.imageUrl,
            startAt: inputToServer(form.startAt),
            endAt: inputToServer(form.endAt)!
        })
    }

    const onDelete = async () => {
        const yes = await ask({
            title: '이 소식을 지울까요?',
            description:
                '지운 소식은 되돌릴 수 없고, 손님 화면에서도 바로 빠져요.',
            confirmText: '지우기',
            danger: true
        })
        if (yes) remove.mutate()
    }

    const busy = save.isPending || remove.isPending || uploading
    const period = form.endAt
        ? formatPeriod(
              inputToServer(form.startAt),
              inputToServer(form.endAt)!,
              now
          )
        : undefined

    return (
        <form
            noValidate
            onSubmit={submit}
            className="flex flex-col gap-20 pt-12">
            {hidden && (
                <div
                    role="alert"
                    className="rounded-12 bg-primary-100 flex flex-col gap-4 p-16">
                    <p className="text-body2-semibold text-primary-800">
                        운영자가 이 소식을 내렸어요
                    </p>
                    <p className="text-caption-medium text-gray-7 break-keep">
                        {news?.hiddenReason || '이유가 적혀 있지 않아요.'} 내린
                        소식은 고칠 수 없어요. 지우고 새로 올려 주세요.
                    </p>
                </div>
            )}
            <fieldset
                disabled={hidden}
                className="flex flex-col gap-20">
                <div
                    role="radiogroup"
                    aria-label="소식 종류"
                    className="flex flex-col gap-8">
                    <span className="text-body2-semibold text-gray-7">
                        종류
                    </span>
                    <div className="flex gap-8">
                        {NEWS_KINDS.map(k => (
                            <button
                                key={k.value}
                                type="button"
                                role="radio"
                                aria-checked={form.kind === k.value}
                                onClick={() => set('kind')(k.value)}
                                className={cn(
                                    'text-body2-semibold min-h-44 flex-1 rounded-full border',
                                    form.kind === k.value
                                        ? 'border-gray-7 bg-gray-7 text-white'
                                        : 'border-gray-2 text-gray-7 bg-white'
                                )}>
                                {k.label}
                            </button>
                        ))}
                    </div>
                    {show('kind') && (
                        <p
                            role="alert"
                            className="text-caption-medium text-primary-700">
                            {show('kind')}
                        </p>
                    )}
                </div>
                <TextField
                    label="제목"
                    value={form.title}
                    onChange={set('title')}
                    placeholder="예: 점심 국밥 1,000원 할인"
                    count={{ value: form.title.trim().length, max: TITLE_MAX }}
                    error={show('title')}
                />
                <TextArea
                    label="내용"
                    value={form.body}
                    onChange={set('body')}
                    placeholder={'예: 평일 11:30~14:00\n포장도 돼요'}
                    count={{ value: form.body.trim().length, max: BODY_MAX }}
                    hint="인터넷 주소(링크)는 넣을 수 없어요."
                    error={show('body')}
                />
                <PhotoField
                    label="사진"
                    value={form.imageUrl}
                    onChange={set('imageUrl')}
                    onBusyChange={setUploading}
                />
                <div className="flex flex-col gap-12">
                    <TextField
                        label="시작"
                        optional
                        type="datetime-local"
                        value={form.startAt}
                        onChange={set('startAt')}
                        hint="비워 두면 올리는 즉시 보여요. 한국 시각이에요."
                        error={show('startAt')}
                    />
                    <TextField
                        label="끝"
                        type="datetime-local"
                        value={form.endAt}
                        onChange={set('endAt')}
                        hint="게시 기간은 최대 60일이에요."
                        error={show('endAt')}
                    />
                    <div className="flex flex-wrap gap-8">
                        {PERIOD_PRESETS.map(p => (
                            <button
                                key={p.label}
                                type="button"
                                onClick={() =>
                                    set('endAt')(endOfDayAfter(p.days, now))
                                }
                                className={buttonClass({
                                    color: 'weak',
                                    size: 'sm'
                                })}>
                                {p.label}
                            </button>
                        ))}
                    </div>
                </div>
            </fieldset>

            <section
                aria-labelledby="preview-title"
                className="flex flex-col gap-8">
                <h2
                    id="preview-title"
                    className="text-body2-semibold text-gray-7">
                    손님에게 이렇게 보여요
                </h2>
                <div className="rounded-12 border-gray-2 border px-20 py-16">
                    <NewsCard
                        kind={form.kind}
                        title={form.title.trim()}
                        body={form.body.trim()}
                        imageUrl={form.imageUrl}
                        period={period}
                        createdAt={news?.createdAt}
                    />
                </div>
            </section>

            {serverError && (
                <div
                    role="alert"
                    className="flex flex-col gap-8">
                    <p className="text-body2-medium text-primary-700">
                        {serverError}
                    </p>
                    {conflict && onReload && (
                        <button
                            type="button"
                            onClick={onReload}
                            className={buttonClass({
                                color: 'weak',
                                size: 'sm'
                            })}>
                            최신 내용 불러오기
                        </button>
                    )}
                </div>
            )}

            <div className="flex flex-col gap-8">
                {!hidden && (
                    <button
                        type="submit"
                        disabled={busy}
                        className={buttonClass({ size: 'lg', off: busy })}>
                        {save.isPending
                            ? '저장하는 중…'
                            : news
                              ? '고친 내용 올리기'
                              : '올리기'}
                    </button>
                )}
                {news && (
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => void onDelete()}
                        className={buttonClass({
                            color: 'weak',
                            size: 'lg',
                            off: busy
                        })}>
                        {remove.isPending ? '지우는 중…' : '소식 지우기'}
                    </button>
                )}
            </div>
            {dialog}
        </form>
    )
}
