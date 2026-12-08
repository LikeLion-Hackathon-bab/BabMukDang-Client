import { useEffect, useRef, useState } from 'react'
import { DeleteIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import {
    useCancelRedemption,
    useCurrentRedemption,
    useStartRedemption
} from '@/query/couponQuery'
import {
    couponCodeErrorMessage,
    formatCountdown,
    isFinalCouponError
} from '@/lib/couponCode'

import {
    BaseModal,
    type BaseModalChildrenProps
} from '@/components/modals/BaseModal'
import { GoodBadChip } from '@/components/shared/GoodBadChip'

type CouponNotifyProps = {
    restaurantName: string
    condition: string
    serviceItem: string
    canUseAgain: boolean
    expirationDate: string
    couponType: string
    couponImageUrl: string
    // Spring couponId. 사용 코드를 받고 상태를 묻는 데 쓴다
    couponId: number
    // 시작일·시간대·최소 주문 같은 추가 조건 줄
    extraConditions?: string[]
    // 직원이 승인해 사용 처리됐을 때
    onApproved?: () => void
    // 다시 해도 안 되는 오류(이미 사용·만료·없음). 목록을 새로 받게 한다
    onFinalError?: (message: string) => void
}

export function CouponModal({
    open,
    id,
    onClose,
    onAccept,
    restaurantName,
    condition,
    serviceItem,
    canUseAgain,
    expirationDate,
    couponType,
    couponImageUrl,
    couponId,
    extraConditions,
    onApproved,
    onFinalError
}: CouponNotifyProps & BaseModalChildrenProps) {
    return (
        <BaseModal
            open={open}
            id={id}
            onClose={onClose}
            onAccept={onAccept}>
            <CouponModalContent
                restaurantName={restaurantName}
                condition={condition}
                serviceItem={serviceItem}
                canUseAgain={canUseAgain}
                expirationDate={expirationDate}
                couponType={couponType}
                couponImageUrl={couponImageUrl}
                couponId={couponId}
                extraConditions={extraConditions}
                onApproved={onApproved}
                onFinalError={onFinalError}
            />
        </BaseModal>
    )
}

function CouponModalContent({
    titleId,
    onClose,
    restaurantName,
    condition,
    serviceItem,
    canUseAgain,
    expirationDate,
    couponType,
    couponImageUrl,
    couponId,
    extraConditions,
    onApproved,
    onFinalError
}: BaseModalChildrenProps & CouponNotifyProps) {
    return (
        <div className="shadow-drop-1 rounded-16 relative mx-auto w-full max-w-400 bg-white px-20 py-24">
            {/* Close icon */}
            {/* 아이콘 자리(위·오른쪽 16px)는 그대로, 누르는 영역만 44px(A4) */}
            <button
                type="button"
                onClick={onClose}
                className="absolute top-2 right-2 flex size-44 items-center justify-center"
                aria-label="닫기">
                <DeleteIcon strokecolor={COLORS.gray5} />
            </button>
            {/* 쿠폰 정보 */}
            <div className="flex w-full flex-col items-center gap-16">
                {/* 상단 음식점 정보 */}
                <div className="flex w-full items-center justify-center gap-12">
                    <img
                        className="rounded-5 bg-gray-2 size-62 flex-none"
                        src={couponImageUrl}
                        alt=""
                    />
                    <div className="flex flex-col items-start gap-6">
                        <span
                            id={titleId}
                            className="text-title2-semibold text-center text-black">
                            {restaurantName}
                        </span>
                        <div className="flex items-start gap-6">
                            <span className="text-body1-semibold text-gray-7">
                                {serviceItem}
                            </span>
                            <GoodBadChip
                                text={couponType}
                                isGood={true}
                            />
                        </div>
                    </div>
                </div>
                <div className="flex w-full flex-col items-center gap-10">
                    {/* 사용 코드: 매장 직원이 이 숫자를 넣고 승인하면 사용 처리된다 */}
                    <RedemptionPanel
                        couponId={couponId}
                        onApproved={onApproved}
                        onFinalError={onFinalError}
                    />
                    {/* 하단 쿠폰 정보 */}
                    <div className="flex flex-col items-start gap-2">
                        <span className="text-caption-medium text-gray-5">
                            사용 조건: {condition}
                        </span>
                        {extraConditions?.map(line => (
                            <span
                                key={line}
                                className="text-caption-medium text-gray-5">
                                {line}
                            </span>
                        ))}
                        <span className="text-caption-medium text-gray-5">
                            사용 기한: {expirationDate}
                        </span>
                        <span className="text-caption-medium text-gray-5">
                            중복 사용: {canUseAgain ? '가능' : '불가'}
                        </span>
                    </div>
                </div>
            </div>
        </div>
    )
}

// 사용 코드 받기 → 코드·남은 시간 → 직원 승인 확인(3초마다 조회)
function RedemptionPanel({
    couponId,
    onApproved,
    onFinalError
}: {
    couponId: number
    onApproved?: () => void
    onFinalError?: (message: string) => void
}) {
    const [asked, setAsked] = useState(false)
    const [error, setError] = useState('')
    const onError = (fallback: string) => (e: Error) => {
        const message = couponCodeErrorMessage(e, fallback)
        setError(message)
        if (isFinalCouponError(e)) onFinalError?.(message)
    }
    const { data, dataUpdatedAt, refetch } = useCurrentRedemption(
        couponId,
        asked
    )
    const start = useStartRedemption(
        couponId,
        onError('사용 코드를 받지 못했어요. 잠시 후 다시 시도해 주세요.')
    )
    const cancel = useCancelRedemption(
        couponId,
        onError('취소하지 못했어요. 잠시 후 다시 시도해 주세요.')
    )
    const redemption = data?.data ?? null
    const status = redemption?.status

    // 서버가 준 남은 초를 받은 시각부터 1초씩 줄인다(기기 시계와 상관없이)
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        if (status !== 'PENDING') return
        const timer = window.setInterval(() => setNow(Date.now()), 1000)
        return () => window.clearInterval(timer)
    }, [status])
    const left =
        status === 'PENDING' && redemption
            ? redemption.remainingSeconds -
              Math.floor(Math.max(0, now - dataUpdatedAt) / 1000)
            : 0
    // 0초가 되면 한 번 다시 물어 EXPIRED 로 바꾼다
    const expiredAsked = useRef<number | null>(null)
    useEffect(() => {
        if (status === 'PENDING' && left <= 0 && redemption) {
            if (expiredAsked.current !== redemption.redemptionId) {
                expiredAsked.current = redemption.redemptionId
                refetch()
            }
        }
    }, [status, left, redemption, refetch])

    const approvedFired = useRef(false)
    useEffect(() => {
        if (status === 'APPROVED' && !approvedFired.current) {
            approvedFired.current = true
            onApproved?.()
        }
    }, [status, onApproved])

    const issue = () => {
        setError('')
        setAsked(true)
        start.mutate()
    }

    if (status === 'PENDING' && redemption?.code && left > 0)
        return (
            <div className="flex w-full flex-col items-center gap-8">
                <span className="text-caption-medium text-gray-6">
                    매장 직원에게 이 코드를 보여 주세요
                </span>
                <span
                    className="text-title1-semibold text-gray-8 tracking-[0.3em]"
                    aria-label={`사용 코드 ${redemption.code.split('').join(' ')}`}>
                    {redemption.code}
                </span>
                <span
                    className="text-caption-medium text-primary-700"
                    role="timer"
                    aria-live="off">
                    남은 시간 {formatCountdown(left)}
                </span>
                <span className="text-caption-medium text-gray-5">
                    직원이 승인하면 사용 완료돼요. 아직 사용 전이에요.
                </span>
                <div className="flex w-full gap-8">
                    <button
                        type="button"
                        disabled={cancel.isPending}
                        onClick={() => {
                            setError('')
                            cancel.mutate()
                        }}
                        className="border-gray-3 text-body2-semibold text-gray-7 min-h-44 flex-1 rounded-full border bg-white">
                        취소
                    </button>
                    <button
                        type="button"
                        disabled={start.isPending}
                        onClick={issue}
                        className="bg-gray-7 text-body2-semibold min-h-44 flex-1 rounded-full text-white">
                        새 코드 받기
                    </button>
                </div>
                <p
                    role="status"
                    className="text-caption-medium text-gray-6">
                    {error}
                </p>
            </div>
        )

    if (status === 'APPROVED')
        return (
            <p
                role="status"
                className="text-body1-semibold text-primary-700 py-12">
                사용 완료됐어요.
            </p>
        )

    const note =
        status === 'EXPIRED' || (status === 'PENDING' && left <= 0)
            ? '코드 시간이 지났어요. 새 코드를 받아 주세요.'
            : status === 'CANCELLED'
              ? '코드를 취소했어요.'
              : ''
    return (
        <div className="flex w-full flex-col items-center gap-8">
            {note && (
                <span className="text-caption-medium text-gray-6">{note}</span>
            )}
            <button
                type="button"
                disabled={start.isPending}
                onClick={issue}
                className="bg-gray-7 text-body1-semibold w-full rounded-full py-12 text-white">
                {note ? '새 코드 받기' : '사용 코드 받기'}
            </button>
            <span className="text-caption-medium text-gray-5">
                코드는 2분 동안 쓸 수 있어요. 매장에서 받아 주세요.
            </span>
            <p
                role="status"
                className="text-caption-medium text-gray-6">
                {error}
            </p>
        </div>
    )
}
