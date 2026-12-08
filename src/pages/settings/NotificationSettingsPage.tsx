import { useEffect, useId, useState } from 'react'

import { useHeader } from '@/hooks'
import { ActionToast } from '@/components'
import { PushOptInCard } from '@/components/features/notification'
import {
    useMarketingAgreement,
    useNotificationSettings,
    useUpdateMarketingAgreement,
    useUpdateNotificationSettings
} from '@/query/notificationSettingsQuery'
import type { NotificationSettings } from '@/apis/notificationSettings'
import {
    marketingNotice,
    marketingStateLabel,
    normalizeTime,
    quietRangeLabel
} from '@/lib/notificationSettings'

const SAVE_FAILED = '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
const SAME_TIME = '시작과 끝 시간을 다르게 골라 주세요.'

type GroupKey = 'activity' | 'meal' | 'benefit' | 'news'

const GROUPS: { key: GroupKey; label: string; description: string }[] = [
    {
        key: 'activity',
        label: '활동',
        description: '좋아요, 댓글, 답글, 태그, 친구 요청'
    },
    {
        key: 'meal',
        label: '밥약',
        description:
            '공고 참여·변경·취소, 참가 신청, 빈자리, 매칭, 초대, 약속 조율·확정·취소, 약속 전 알림'
    },
    {
        key: 'benefit',
        label: '혜택',
        description: '챌린지 달성, 쿠폰 지급, 친구 초대 보상'
    },
    { key: 'news', label: '동네 소식', description: '학교·동네·가게 소식' }
]

function Switch({
    checked,
    disabled,
    labelledBy,
    describedBy,
    onChange
}: {
    checked: boolean
    disabled?: boolean
    labelledBy: string
    describedBy?: string
    onChange: (next: boolean) => void
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-labelledby={labelledBy}
            aria-describedby={describedBy}
            disabled={disabled}
            onClick={() => onChange(!checked)}
            className={`rounded-20 relative flex h-32 w-52 shrink-0 items-center p-3 transition-colors duration-200 before:absolute before:inset-x-0 before:-inset-y-6 before:content-[''] disabled:opacity-40 ${
                checked ? 'bg-primary-500' : 'bg-gray-3'
            }`}>
            <span
                aria-hidden
                className={`shadow-drop-1 size-26 rounded-full bg-white transition-transform duration-200 ${
                    checked ? 'translate-x-20' : 'translate-x-0'
                }`}
            />
        </button>
    )
}

function SwitchRow({
    label,
    description,
    checked,
    disabled,
    onChange
}: {
    label: string
    description?: string
    checked: boolean
    disabled?: boolean
    onChange: (next: boolean) => void
}) {
    const id = useId()
    return (
        <div className="flex min-h-56 items-center justify-between gap-12 py-8">
            <div className="flex min-w-0 flex-col gap-2">
                <span
                    id={`${id}-label`}
                    className="text-body1-semibold text-gray-8">
                    {label}
                </span>
                {description && (
                    <span
                        id={`${id}-desc`}
                        className="text-caption-medium text-gray-6 break-keep">
                        {description}
                    </span>
                )}
            </div>
            <Switch
                checked={checked}
                disabled={disabled}
                labelledBy={`${id}-label`}
                describedBy={description ? `${id}-desc` : undefined}
                onChange={onChange}
            />
        </div>
    )
}

function TimeField({
    label,
    value,
    disabled,
    onCommit
}: {
    label: string
    value: string
    disabled?: boolean
    /** 저장을 시작했으면 true. false면 입력칸을 원래 값으로 되돌린다. */
    onCommit: (hhmm: string) => boolean
}) {
    const id = useId()
    const [draft, setDraft] = useState(value)
    useEffect(() => setDraft(value), [value])
    const commit = () => {
        const v = normalizeTime(draft)
        if (!v) {
            setDraft(value)
            return
        }
        if (v !== value && !onCommit(v)) setDraft(value)
    }
    return (
        <div className="flex min-w-136 flex-1 flex-col gap-4">
            <label
                htmlFor={id}
                className="text-caption-medium text-gray-6">
                {label}
            </label>
            <input
                id={id}
                type="time"
                step={600}
                value={draft}
                disabled={disabled}
                onChange={e => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={e => {
                    if (e.key === 'Enter') commit()
                }}
                className="rounded-12 text-body1-medium text-gray-8 border-gray-3 min-h-44 w-full min-w-0 border bg-white px-12 disabled:opacity-40"
            />
        </div>
    )
}

export function NotificationSettingsPage() {
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle('알림 설정')
    }, [])
    const [toast, setToast] = useState<string | null>(null)
    const settings = useNotificationSettings()
    const update = useUpdateNotificationSettings(() => setToast(SAVE_FAILED))
    const marketing = useMarketingAgreement()
    const updateMarketing = useUpdateMarketingAgreement(
        (item, agreed) =>
            setToast(marketingNotice(agreed, item?.changedAt ?? null)),
        () => setToast(SAVE_FAILED)
    )

    const s = settings.data
    const save = (patch: Partial<NotificationSettings>) => {
        update.mutate(patch)
    }
    const quietError =
        s && s.quietEnabled && s.quietStart === s.quietEnd ? SAME_TIME : null

    return (
        <div className="flex flex-col pb-40">
            <PushOptInCard />
            {settings.isPending && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6 px-20 py-24">
                    알림 설정을 불러오는 중이에요.
                </p>
            )}
            {settings.isError && (
                <div className="flex flex-col items-start gap-8 px-20 py-24">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7">
                        알림 설정을 불러오지 못했어요.
                    </p>
                    <button
                        type="button"
                        onClick={() => settings.refetch()}
                        className="rounded-12 text-body2-semibold min-h-44 bg-black px-16 text-white">
                        다시 불러오기
                    </button>
                </div>
            )}
            {s && (
                <>
                    <section
                        aria-labelledby="push-all"
                        className="flex flex-col px-20 pt-16">
                        <h2
                            id="push-all"
                            className="sr-only">
                            푸시 알림
                        </h2>
                        <SwitchRow
                            label="푸시 알림 받기"
                            description="꺼도 알림함에는 그대로 쌓여요."
                            checked={s.pushEnabled}
                            onChange={v => save({ pushEnabled: v })}
                        />
                    </section>

                    <section
                        aria-labelledby="push-groups"
                        className="border-gray-2 mt-8 flex flex-col border-t px-20 pt-16">
                        <h2
                            id="push-groups"
                            className="text-body2-semibold text-gray-6">
                            받을 알림
                        </h2>
                        {GROUPS.map(g => (
                            <SwitchRow
                                key={g.key}
                                label={g.label}
                                description={g.description}
                                checked={s[g.key]}
                                disabled={!s.pushEnabled}
                                onChange={v => save({ [g.key]: v })}
                            />
                        ))}
                    </section>

                    <section
                        aria-labelledby="push-quiet"
                        className="border-gray-2 mt-8 flex flex-col border-t px-20 pt-16">
                        <h2
                            id="push-quiet"
                            className="text-body2-semibold text-gray-6">
                            방해 금지 시간
                        </h2>
                        <SwitchRow
                            label="방해 금지 시간 쓰기"
                            description={
                                s.quietEnabled
                                    ? `${quietRangeLabel(s.quietStart, s.quietEnd)} 푸시를 보내지 않아요.`
                                    : '정한 시간에는 푸시를 보내지 않아요.'
                            }
                            checked={s.quietEnabled}
                            disabled={!s.pushEnabled}
                            onChange={v => save({ quietEnabled: v })}
                        />
                        {s.quietEnabled && (
                            <div className="flex flex-wrap gap-12 pb-8">
                                <TimeField
                                    label="시작"
                                    value={s.quietStart}
                                    disabled={!s.pushEnabled}
                                    onCommit={v => {
                                        if (v === s.quietEnd) {
                                            setToast(SAME_TIME)
                                            return false
                                        }
                                        save({ quietStart: v })
                                        return true
                                    }}
                                />
                                <TimeField
                                    label="끝"
                                    value={s.quietEnd}
                                    disabled={!s.pushEnabled}
                                    onCommit={v => {
                                        if (v === s.quietStart) {
                                            setToast(SAME_TIME)
                                            return false
                                        }
                                        save({ quietEnd: v })
                                        return true
                                    }}
                                />
                            </div>
                        )}
                        {quietError && (
                            <p
                                role="alert"
                                className="text-caption-medium text-gray-6">
                                {quietError}
                            </p>
                        )}
                    </section>
                </>
            )}

            {marketing.data && (
                <section
                    aria-labelledby="push-marketing"
                    className="border-gray-2 mt-8 flex flex-col border-t px-20 pt-16">
                    <h2
                        id="push-marketing"
                        className="text-body2-semibold text-gray-6">
                        광고성 알림
                    </h2>
                    <SwitchRow
                        label="혜택·이벤트 소식 받기 (선택)"
                        description="가게 홍보와 할인 소식이에요. 밤 9시부터 아침 8시까지는 보내지 않아요."
                        checked={marketing.data.agreed}
                        disabled={updateMarketing.isPending}
                        onChange={v =>
                            updateMarketing.mutate({
                                version: marketing.data!.currentVersion,
                                agreed: v
                            })
                        }
                    />
                    {marketing.data.changedAt && (
                        <p className="text-caption-medium text-gray-6 pb-8">
                            {marketingStateLabel(
                                marketing.data.agreed,
                                marketing.data.changedAt
                            )}
                        </p>
                    )}
                </section>
            )}

            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
