import { useEffect, useState } from 'react'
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
import { useMyCoupons, useRedeemCoupon } from '@/query/couponQuery'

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
    const { mutate: redeem, isPending } = useRedeemCoupon(
        () => setToast('쿠폰을 사용했어요.'),
        () => setToast('쿠폰을 사용하지 못했어요. 다시 시도해 주세요.')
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
                <span className="text-body2-medium text-gray-5">
                    쿠폰을 불러오는 중…
                </span>
            )}
            {isError && (
                <button
                    type="button"
                    className="text-body2-medium text-gray-6"
                    onClick={() => refetch()}>
                    쿠폰을 불러오지 못했어요. 다시 불러오기
                </button>
            )}
            {data && coupons.length === 0 && <CouponEmptyView />}
            {coupons.map(coupon => (
                <CouponCard
                    key={coupon.couponId}
                    coupon={coupon}
                    isUsing={isPending}
                    onUse={() => redeem(coupon.couponId)}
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
    isUsing,
    onUse
}: {
    coupon: CouponResponse
    isUsing: boolean
    onUse: () => void
}) => {
    const isUsed = coupon.used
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
                        isUsed ? 'bg-gray-2' : 'bg-white'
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
                    disabled={isUsed}
                    forId={modalId}
                    className={`rounded-12 shadow-drop-1 ${
                        isUsed ? 'bg-gray-2' : 'bg-white'
                    } flex-none flex-col items-center justify-center overflow-hidden pt-21 pr-22 pb-20 pl-23`}>
                    <div className="flex flex-col items-center justify-between gap-8">
                        {/* 시안 2329:10326: '사용하기' 글자·아이콘은 주황. 아이콘 SVG 는 색이 박혀 있어 CSS 로 덮는다. */}
                        {isUsed ? (
                            <ChallengeFillIcon />
                        ) : (
                            <BarcodeIcon className="[&_path]:stroke-primary-main" />
                        )}
                        <span
                            className={`text-caption-medium ${isUsed ? 'text-gray-6' : 'text-primary-main'}`}>
                            {isUsed ? '사용 완료' : '사용하기'}
                        </span>
                    </div>
                </ModalTrigger>
            </div>
            {!isUsed && (
                <CouponModal
                    id={modalId}
                    onAccept={onUse}
                    restaurantName={restaurantName}
                    condition={coupon.condition}
                    serviceItem={coupon.title}
                    canUseAgain={false}
                    expirationDate={expirationDate}
                    couponType={couponType}
                    couponImageUrl={coupon.thumbnailUrl}
                    couponCode={String(coupon.couponId)}
                    isUsing={isUsing}
                />
            )}
        </div>
    )
}
