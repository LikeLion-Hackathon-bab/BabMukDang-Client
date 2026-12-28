import { useEffect, useState } from 'react'
import { LoadError } from '@/components/shared/LoadState'
import { useHeader } from '@/hooks'
import type { VerifyResult } from '@/apis/merchant'
import {
    useApproveRedemption,
    useMerchantHistory,
    useMerchantMe,
    useVerifyCode
} from '@/query/merchantQuery'
import {
    couponCodeErrorMessage,
    couponConditionLines,
    formatCountdown
} from '@/lib/couponCode'
import { formatServerMeetingTime } from '@/lib/serverTime'
import { ownerWebUrl } from '@/lib/ownerWeb'

// 가맹점 직원 화면: 손님이 보여 준 6자리 코드를 넣고 확인 → 승인하면 쿠폰이 사용 처리된다.
// 사장님 웹(owner/)도 이 화면을 그대로 쓴다. 그때는 사장님 웹 링크를 숨긴다.
export function MerchantPage({
    showOwnerWebLink = true,
    title = '가맹점 쿠폰 확인'
}: {
    showOwnerWebLink?: boolean
    title?: string
} = {}) {
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle(title)
    }, [setTitle, title])
    const ownerWeb = showOwnerWebLink ? ownerWebUrl() : null
    const me = useMerchantMe()
    const history = useMerchantHistory(me.isSuccess)
    const verify = useVerifyCode()
    const approve = useApproveRedemption()
    const [code, setCode] = useState('')
    const [found, setFound] = useState<VerifyResult | null>(null)
    const [foundAt, setFoundAt] = useState(0)
    const [minOrderChecked, setMinOrderChecked] = useState(false)
    const [message, setMessage] = useState('')
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        if (!found) return
        const timer = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(timer)
    }, [found])

    if (me.isLoading)
        return (
            <p className="text-body2-medium text-gray-5 pt-16">불러오는 중…</p>
        )
    if (me.isError)
        return (
            <p className="text-body2-medium text-gray-6 pt-16">
                {couponCodeErrorMessage(
                    me.error,
                    '가맹점 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
                )}
            </p>
        )

    const left = found
        ? found.remainingSeconds - Math.floor((now - foundAt) / 1000)
        : 0
    const onVerify = (e: React.FormEvent) => {
        e.preventDefault()
        const value = code.trim()
        if (!/^\d{6}$/.test(value)) {
            setMessage('코드는 숫자 6자리예요.')
            return
        }
        setMessage('')
        setFound(null)
        verify.mutate(value, {
            onSuccess: res => {
                setFound(res.data)
                setFoundAt(Date.now())
                setNow(Date.now())
                setMinOrderChecked(false)
            },
            onError: err =>
                setMessage(
                    couponCodeErrorMessage(
                        err,
                        '코드를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.'
                    )
                )
        })
    }
    const onApprove = () => {
        if (!found) return
        approve.mutate(
            {
                redemptionId: found.redemptionId,
                code: found.code,
                minOrderConfirmed: minOrderChecked
            },
            {
                onSuccess: res => {
                    setFound(null)
                    setCode('')
                    setMessage(
                        `${res.data.memberName}님의 ${res.data.couponTitle} 쿠폰을 사용 처리했어요.`
                    )
                },
                onError: err =>
                    setMessage(
                        couponCodeErrorMessage(
                            err,
                            '승인하지 못했어요. 잠시 후 다시 시도해 주세요.'
                        )
                    )
            }
        )
    }
    const needsMinOrder = !!found?.minOrderAmount
    const canApprove =
        !!found &&
        found.usable &&
        left > 0 &&
        (!needsMinOrder || minOrderChecked) &&
        !approve.isPending

    return (
        <div className="flex w-full flex-col gap-20 pt-16 pb-40">
            <p className="text-body1-semibold text-gray-8">
                {me.data?.data.merchantName}
            </p>
            <form
                className="flex flex-col gap-8"
                onSubmit={onVerify}>
                <label
                    htmlFor="redemptionCodeInput"
                    className="text-body2-semibold text-gray-8">
                    손님 사용 코드
                </label>
                <div className="flex gap-8">
                    <input
                        id="redemptionCodeInput"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={code}
                        onChange={e =>
                            setCode(e.target.value.replace(/\D/g, ''))
                        }
                        placeholder="숫자 6자리"
                        className="rounded-12 border-gray-3 text-title2-semibold min-w-0 flex-1 border bg-white px-12 py-10 tracking-[0.2em]"
                    />
                    <button
                        type="submit"
                        disabled={verify.isPending}
                        className="bg-gray-7 text-body1-semibold min-h-44 flex-none rounded-full px-20 text-white">
                        확인
                    </button>
                </div>
            </form>
            <p
                role="status"
                className="text-body2-medium text-gray-7">
                {message}
            </p>

            {found && (
                <section
                    aria-label="확인한 쿠폰"
                    className="rounded-12 shadow-drop-1 flex flex-col gap-8 bg-white p-16">
                    <span className="text-body1-semibold text-gray-8">
                        {found.couponTitle}
                    </span>
                    <span className="text-caption-medium text-gray-6">
                        손님 {found.memberName} · {found.shopName}
                    </span>
                    <span className="text-caption-medium text-gray-6">
                        사용 조건: {found.condition}
                    </span>
                    {couponConditionLines(found).map(line => (
                        <span
                            key={line}
                            className="text-caption-medium text-gray-6">
                            {line}
                        </span>
                    ))}
                    <span className="text-caption-medium text-primary-700">
                        {left > 0
                            ? `코드 남은 시간 ${formatCountdown(left)}`
                            : '코드 시간이 지났어요. 손님에게 새 코드를 받아 주세요.'}
                    </span>
                    {!found.usable && (
                        <span className="text-caption-medium text-gray-7">
                            {found.unusableMessage}
                        </span>
                    )}
                    {needsMinOrder && (
                        <label className="text-body2-medium text-gray-8 flex min-h-44 items-center gap-8">
                            <input
                                type="checkbox"
                                checked={minOrderChecked}
                                onChange={e =>
                                    setMinOrderChecked(e.target.checked)
                                }
                                className="size-20"
                            />
                            주문 금액이{' '}
                            {found.minOrderAmount?.toLocaleString('ko-KR')}원
                            이상인 것을 확인했어요
                        </label>
                    )}
                    <button
                        type="button"
                        disabled={!canApprove}
                        onClick={onApprove}
                        className="bg-primary-700 text-body1-semibold disabled:bg-gray-3 mt-4 min-h-44 rounded-full text-white">
                        승인하고 사용 처리
                    </button>
                </section>
            )}

            <section
                aria-labelledby="merchant-history-title"
                className="flex flex-col gap-8">
                <h2
                    id="merchant-history-title"
                    className="text-body2-semibold text-gray-8">
                    오늘 사용 내역 {history.data?.data.count ?? 0}건
                </h2>
                {history.isError && (
                    <LoadError
                        text="사용 내역을 불러오지 못했어요."
                        onRetry={() => history.refetch()}
                        className="py-16"
                    />
                )}
                <ul className="flex flex-col gap-6">
                    {history.data?.data.items.map(item => (
                        <li
                            key={item.redemptionId}
                            className="text-caption-medium text-gray-6 flex justify-between gap-8">
                            <span className="min-w-0 truncate">
                                {item.couponTitle} · {item.memberName}
                            </span>
                            <span className="flex-none">
                                {formatServerMeetingTime(item.approvedAt)}
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
            {ownerWeb && (
                <a
                    href={ownerWeb}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-12 bg-gray-1 text-body2-medium text-gray-7 flex min-h-44 items-center justify-between gap-8 px-16 py-12">
                    <span className="break-keep">
                        사장님 웹에서 가게 소식도 올릴 수 있어요
                    </span>
                    <span
                        aria-hidden="true"
                        className="flex-none">
                        ›
                    </span>
                    <span className="sr-only">(새 창)</span>
                </a>
            )}
        </div>
    )
}
