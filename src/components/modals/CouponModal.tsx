import { DeleteIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'

import {
    BaseModal,
    type BaseModalChildrenProps,
    GoodBadChip
} from '@/components'

type CouponNotifyProps = {
    restaurantName: string
    condition: string
    serviceItem: string
    canUseAgain: boolean
    expirationDate: string
    couponType: string
    couponImageUrl: string
    // 쿠폰마다 다른 바코드를 그리기 위한 쿠폰 번호(Spring couponId)
    couponCode: string
    isUsing?: boolean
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
    couponCode,
    isUsing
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
                couponCode={couponCode}
                isUsing={isUsing}
            />
        </BaseModal>
    )
}

function CouponModalContent({
    titleId,
    onClose,
    onAccept,
    restaurantName,
    condition,
    serviceItem,
    canUseAgain,
    expirationDate,
    couponType,
    couponImageUrl,
    couponCode,
    isUsing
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
                    {/* 쿠폰 바코드: 쿠폰 번호로 그린다 */}
                    <CouponBarcode code={couponCode} />
                    {/* 하단 쿠폰 정보 */}
                    <div className="flex flex-col items-start gap-2">
                        <span className="text-caption-medium text-gray-5">
                            사용 조건: {condition}
                        </span>
                        <span className="text-caption-medium text-gray-5">
                            사용 기한: {expirationDate}
                        </span>
                        <span className="text-caption-medium text-gray-5">
                            중복 사용: {canUseAgain ? '가능' : '불가'}
                        </span>
                    </div>
                </div>
                {onAccept && (
                    <button
                        type="button"
                        disabled={isUsing}
                        onClick={() => onAccept()}
                        className="bg-gray-7 text-body1-semibold w-full rounded-full py-12 text-white">
                        사용 완료하기
                    </button>
                )}
            </div>
        </div>
    )
}

// 쿠폰 번호 각 자리로 막대 굵기를 정하는 단순 바코드(스캔용 규격 아님)
function CouponBarcode({ code }: { code: string }) {
    const digits = code.padStart(12, '0').split('').map(Number)
    let x = 0
    const bars = digits.flatMap((digit, index) => {
        const width = (digit % 3) + 1
        const gap = ((digit + index) % 2) + 1
        const bar = { x, width }
        x += width + gap
        return [bar]
    })
    return (
        <div className="flex w-full flex-col items-center gap-4">
            <svg
                role="img"
                aria-label={`쿠폰 번호 ${code} 바코드`}
                viewBox={`0 0 ${x} 40`}
                preserveAspectRatio="none"
                className="h-80 w-full">
                {bars.map(bar => (
                    <rect
                        key={bar.x}
                        x={bar.x}
                        y={0}
                        width={bar.width}
                        height={40}
                        fill="#121212"
                    />
                ))}
            </svg>
            <span className="text-caption-medium text-gray-6">{code}</span>
        </div>
    )
}
