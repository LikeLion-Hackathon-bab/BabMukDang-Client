import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { BarcodeIcon, ChallengeFillIcon, EmptyViewIcon } from '@/assets/icons'

import { useHeader } from '@/hooks'
import {
    ActionToast,
    CouponModal,
    FilterList,
    ModalTrigger,
    GoodBadChip
} from '@/components'
import { COUPON_FILTER_LIST } from '@/constants/filters'
import { CouponResponse } from '@/apis/coupon'
import { useMyCoupons } from '@/query/couponQuery'
import { couponConditionLines } from '@/lib/couponCode'
import { useQueryClient } from '@tanstack/react-query'
import { isCouponExpired } from '@/lib/couponExpiry'
import {
    CouponCardSkeleton,
    LoadingSkeleton
} from '@/components/shared/Skeleton'

// 승인 안내를 보여 주는 시간(이 뒤에 쿠폰이 '사용 완료' 탭으로 옮겨 감)
const APPROVED_NOTICE_MS = 2500

const COUPON_TYPE_LABEL: Record<CouponResponse['type'], string> = {
    DISCOUNT: '할인',
    SERVICE: '서비스'
}

// 2025-09-16 → 2025년 9월 16일까지
const formatExpiresAt = (date: string) => {
    const [y, m, d] = date.split('-').map(Number)
    if (!y || !m || !d) return date
    return `${y}년 ${m}월 ${d}일까지`
}

export function CouponStoragePage() {
    const { setTitle } = useHeader()
    const [activeFilter, setActiveFilter] = useState<{
        key: string
        label: string
    }>(COUPON_FILTER_LIST[0])

    const { data, isLoading, isError, refetch } = useMyCoupons()
    const [toast, setToast] = useState<string | null>(null)
    const cache = useQueryClient()
    // 직원이 승인하면 쿠폰이 '사용 완료'로 옮겨 간다. 목록을 바로 새로 받으면 쿠폰 카드와 함께
    // 사용 코드 창이 사라져 "사용 완료됐어요."를 볼 수 없으므로, 잠깐 보여 준 뒤 옮긴다.
    const onApproved = useCallback(() => {
        window.setTimeout(() => {
            setToast('쿠폰을 사용했어요.')
            cache.invalidateQueries({ queryKey: ['myCoupons'] })
        }, APPROVED_NOTICE_MS)
    }, [cache])
    // 이미 쓴·없어진·기간이 지난 쿠폰이 '사용 전'에 남아 다시 눌리지 않게 목록을 새로 받는다
    const onFinalError = useCallback(
        (message: string) => {
            setToast(message)
            refetch()
        },
        [refetch]
    )

    useEffect(() => {
        setTitle('쿠폰 보관함')
    }, [])

    const coupons = (data?.data ?? []).filter(
        coupon =>
            (coupon.used && activeFilter.key === 'used') ||
            (!coupon.used && activeFilter.key === 'unused')
    )

    return (
        <div className="flex w-full flex-col gap-16 pt-16">
            <FilterList
                filterList={COUPON_FILTER_LIST}
                ariaLabel="쿠폰 분류"
                activeFilter={activeFilter}
                setActiveFilter={setActiveFilter}
                className="self-start"
            />
            {isLoading && (
                <LoadingSkeleton text="쿠폰을 불러오는 중…">
                    <CouponCardSkeleton />
                </LoadingSkeleton>
            )}
            {isError && (
                <button
                    type="button"
                    className="text-body2-medium text-gray-6"
                    onClick={() => refetch()}>
                    쿠폰을 불러오지 못했어요. 다시 불러오기
                </button>
            )}
            {data && (data.data ?? []).length === 0 && <CouponEmptyView />}
            {/* 다른 분류에는 쿠폰이 있는데 보관함이 비었다고 하지 않는다(CE-35) */}
            {data && (data.data ?? []).length > 0 && coupons.length === 0 && (
                <p className="text-body2-medium text-gray-5 py-40 text-center">
                    {activeFilter.key === 'used'
                        ? '아직 사용한 쿠폰이 없어요'
                        : '지금 쓸 수 있는 쿠폰이 없어요'}
                </p>
            )}
            {coupons.map(coupon => (
                <CouponCard
                    key={coupon.couponId}
                    coupon={coupon}
                    onApproved={onApproved}
                    onFinalError={onFinalError}
                />
            ))}
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}

// 피그마 2329:9647 쿠폰 보관함 빈 상태
const CouponEmptyView = () => (
    <div className="flex flex-col items-center gap-53 pt-150">
        <div className="flex flex-col items-center gap-17">
            <EmptyViewIcon />
            <div className="flex flex-col items-center gap-6">
                <span className="text-body1-semibold text-gray-8">
                    쿠폰 보관함이 비어있어요.
                </span>
                <span className="text-caption-medium text-gray-5">
                    밥 인증 챌린지를 통해 쿠폰 혜택을 받아봐요!
                </span>
            </div>
        </div>
        <Link
            to="/challenge"
            className="bg-gray-7 text-body1-semibold flex w-280 items-center justify-center rounded-full py-12 text-white">
            챌린지로 바로 가기
        </Link>
    </div>
)

const CouponCard = ({
    coupon,
    onApproved,
    onFinalError
}: {
    coupon: CouponResponse
    onApproved: () => void
    onFinalError: (message: string) => void
}) => {
    const isUsed = coupon.used
    // 기한이 지난 쿠폰은 서버가 사용을 거절(409)하므로 '사용하기'를 띄우지 않는다
    const isExpired = !isUsed && isCouponExpired(coupon.expiresAt)
    const isOff = isUsed || isExpired
    const restaurantName = coupon.shopName
    const couponType = COUPON_TYPE_LABEL[coupon.type] ?? coupon.type
    const expirationDate = formatExpiresAt(coupon.expiresAt)
    const modalId = `coupon-notify-modal-${coupon.couponId}`
    return (
        <div className="relative w-full">
            {/* 카드 내용 */}
            <div className="rounded-12 flex h-full w-full items-stretch justify-between">
                {/* 왼쪽: 쿠폰 정보 */}
                <div
                    className={`rounded-12 shadow-drop-1 flex h-full w-full items-center justify-between ${
                        isOff ? 'bg-gray-2' : 'bg-white'
                    } py-12 pr-10 pl-16`}>
                    <div className="flex w-full flex-col justify-between gap-8">
                        <div className="flex flex-col gap-2">
                            {/* 음식점 정보 */}
                            <div className="flex gap-7">
                                {/* 굵은 줄은 쿠폰 이름, 아래 줄은 쓸 수 있는 가게(19번 V5) */}
                                <span className="text-body2-semibold min-w-0 break-words text-black">
                                    {coupon.title}
                                </span>
                                <GoodBadChip
                                    text={couponType}
                                    isGood={true}
                                />
                            </div>
                            <span className="text-caption-medium text-gray-5">
                                {restaurantName}
                            </span>
                        </div>
                        <span className="text-caption-10 text-gray-5">
                            사용기한: {expirationDate}
                        </span>
                    </div>

                    {/* 음식점 이미지 */}
                    <img
                        loading="lazy"
                        decoding="async"
                        className="rounded-5 bg-gray-2 size-62 flex-none"
                        src={coupon.thumbnailUrl}
                        alt=""
                    />
                </div>

                {/* 오른쪽: 사용여부 */}
                <ModalTrigger
                    disabled={isOff}
                    forId={modalId}
                    className={`rounded-12 shadow-drop-1 ${
                        isOff ? 'bg-gray-2' : 'bg-white'
                    } flex-none flex-col items-center justify-center overflow-hidden pt-21 pr-22 pb-20 pl-23`}>
                    <div className="flex flex-col items-center justify-between gap-8">
                        {/* 시안 2329:10326: '사용하기' 아이콘도 글자와 같은 주황. SVG 에 색이 박혀 있어 CSS 로 덮는다. */}
                        {isOff ? (
                            <ChallengeFillIcon />
                        ) : (
                            <BarcodeIcon className="[&_path]:stroke-primary-700" />
                        )}
                        <span
                            className={`text-caption-medium ${isOff ? 'text-gray-6' : 'text-primary-700'}`}>
                            {isUsed
                                ? '사용 완료'
                                : isExpired
                                  ? '기간 만료'
                                  : '사용하기'}
                        </span>
                    </div>
                </ModalTrigger>
            </div>
            {!isOff && (
                <CouponModal
                    id={modalId}
                    restaurantName={restaurantName}
                    condition={coupon.condition}
                    serviceItem={coupon.title}
                    canUseAgain={false}
                    expirationDate={expirationDate}
                    couponType={couponType}
                    couponImageUrl={coupon.thumbnailUrl}
                    couponId={coupon.couponId}
                    extraConditions={couponConditionLines(coupon)}
                    onApproved={onApproved}
                    onFinalError={onFinalError}
                />
            )}
        </div>
    )
}
