import { parseServerTime } from '@/lib/serverTime'
import { useRef, useState } from 'react'
import { COLORS } from '@/constants/colors'
import { DeleteIcon, KakaoIcon, ShareIcon } from '@/assets/icons'
import { RandomCouponGraphic } from '@/assets/graphics'

import { BaseModal, type BaseModalChildrenProps } from '@/components'
import {
    clearPendingReferralCode,
    inviteLinkOf,
    readPendingReferralCode
} from '@/apis/referral'
import {
    useEnsureReferral,
    useMyReferrals,
    useRedeemReferral
} from '@/query/referralQuery'

export function FriendInviteModal({
    id,
    onClose,
    onAccept
}: BaseModalChildrenProps) {
    return (
        <BaseModal
            id={id}
            className="px-0"
            style={{
                top: '100%',
                left: '50%',
                transform: 'translate(-50%, -100%)',
                animation: 'modalSlideIn 300ms ease-out both'
            }}
            onClose={onClose}
            onAccept={onAccept}>
            <FriendInviteModalContent />
        </BaseModal>
    )
}

function FriendInviteModalContent({
    titleId,
    onClose
}: BaseModalChildrenProps) {
    const [message, setMessage] = useState('')
    // 클립보드를 못 쓰면 링크를 직접 보여 주고 길게 눌러 복사하게 한다(CE-28).
    const [fallbackUrl, setFallbackUrl] = useState('')
    const [invite, setInvite] = useState<{ code: string; link: string }>()
    const [codeInput, setCodeInput] = useState(
        () => readPendingReferralCode() ?? ''
    )
    const [redeemMessage, setRedeemMessage] = useState('')
    const {
        data: referrals,
        isError: referralsError,
        refetch: refetchReferrals
    } = useMyReferrals()
    const { mutateAsync: ensureReferral, isPending } = useEnsureReferral()
    // 등록을 한 번만 보내기 위한 표시. isPending 은 다음 렌더에야 바뀌어서 같은 순간 두 번 누르면
    // 둘 다 나가고, 뒤 요청의 "이미 사용된 초대 코드예요."가 성공 안내를 덮었다(G1-06).
    const redeemingRef = useRef(false)
    const { mutate: redeem, isPending: isRedeeming } = useRedeemReferral(
        () => {
            redeemingRef.current = false
            clearPendingReferralCode()
            setCodeInput('')
            setRedeemMessage('초대 코드를 등록했어요.')
        },
        message => {
            redeemingRef.current = false
            setRedeemMessage(message)
        }
    )
    // 이미 만든 코드가 있으면 바로 보여준다(미사용·미만료, 최근 생성 순).
    const now = Date.now()
    const existing = referrals?.data.find(
        item => !item.used && parseServerTime(item.expiresAt).getTime() > now
    )
    const shown =
        invite ??
        (existing
            ? { code: existing.code, link: inviteLinkOf(existing.code) }
            : undefined)

    // 추천 코드가 담긴 링크(Spring POST /api/v1/referrals)를 준비한다.
    const getLink = async () => {
        if (shown) return shown.link
        const next = await ensureReferral()
        setInvite(next)
        return next.link
    }
    const copyLink = async () => {
        let url: string
        try {
            url = await getLink()
        } catch {
            setFallbackUrl('')
            setMessage('초대 링크를 만들지 못했어요. 다시 시도해 주세요.')
            return
        }
        try {
            await navigator.clipboard.writeText(url)
            setFallbackUrl('')
            setMessage('초대 링크를 복사했어요.')
        } catch {
            setFallbackUrl(url)
            setMessage(
                '복사하지 못했어요. 아래 링크를 길게 눌러 복사해 주세요.'
            )
        }
    }
    const share = async () => {
        if (!navigator.share) return copyLink()
        let url: string
        try {
            url = await getLink()
        } catch {
            setFallbackUrl('')
            setMessage('초대 링크를 만들지 못했어요. 다시 시도해 주세요.')
            return
        }
        try {
            await navigator.share({ title: '밥먹댕', url })
        } catch (error) {
            if (!(error instanceof DOMException && error.name === 'AbortError'))
                await copyLink()
        }
    }
    return (
        <div className="rounded-t-16 w-full bg-white px-20 pt-20 pb-40">
            <div className="flex w-full flex-col items-center gap-20">
                {/* 아이콘은 16px 그대로, 누르는 영역만 44px. 음수 여백으로 보이는 위치는 그대로 둔다(A4) */}
                <button
                    type="button"
                    onClick={onClose}
                    className="-m-14 flex min-h-44 min-w-44 items-center justify-center self-end"
                    aria-label="닫기">
                    <DeleteIcon strokecolor={COLORS.gray5} />
                </button>
                <div className="flex w-full flex-col items-center gap-23">
                    <span
                        id={titleId}
                        className="text-title1-semibold text-gray-8 text-center">
                        친구 초대해서 랜덤 쿠폰 받고
                        <br />
                        같이 밥 먹어요!
                    </span>
                    <div className="flex w-full flex-col items-center gap-30">
                        <RandomCouponGraphic />
                        {/* 시안: 그림 아래 검정 "초대 링크 복사하기"와 노랑 "초대장 보내러 가기" 두 버튼 */}
                        <div className="flex w-full flex-col gap-10">
                            <CopyLinkButton
                                onClick={isPending ? undefined : copyLink}
                            />
                            <ShareButton
                                onClick={isPending ? undefined : share}
                            />
                            <p role="status">{message}</p>
                            {fallbackUrl && (
                                <p className="text-body2-medium text-gray-7 break-all select-all">
                                    {fallbackUrl}
                                </p>
                            )}
                        </div>
                        {/* 시안에 없는 추천인 코드 확인·등록(확정 기능 F85)은 버튼 아래 구분선 밑에 둔다 */}
                        <div className="border-gray-2 flex w-full items-center justify-between border-t pt-20">
                            <span className="text-body2-semibold text-gray-8">
                                내 초대 코드
                            </span>
                            {!shown && referralsError ? (
                                // 코드를 못 불러온 것을 '-'(코드 없음)와 구별한다(CE-28).
                                <button
                                    type="button"
                                    className="text-body2-medium text-gray-6 min-h-44"
                                    onClick={() => refetchReferrals()}>
                                    코드를 불러오지 못했어요. 다시 불러오기
                                </button>
                            ) : (
                                <span
                                    className="text-body1-semibold text-primary-700"
                                    aria-label="내 초대 코드 값">
                                    {shown?.code ?? '-'}
                                </span>
                            )}
                        </div>
                        {/* 받은 초대 코드 등록(Spring POST /api/v1/referrals/redeem) */}
                        <form
                            className="-mt-16 flex w-full flex-col gap-8"
                            onSubmit={e => {
                                e.preventDefault()
                                const code = codeInput.trim()
                                if (
                                    !code ||
                                    isRedeeming ||
                                    redeemingRef.current
                                )
                                    return
                                redeemingRef.current = true
                                redeem(code)
                            }}>
                            <label
                                htmlFor="referralCodeInput"
                                className="text-body2-semibold text-gray-8">
                                받은 초대 코드 등록
                            </label>
                            <div className="rounded-12 border-gray-2 flex w-full items-center gap-10 border bg-white p-12">
                                <input
                                    id="referralCodeInput"
                                    type="text"
                                    value={codeInput}
                                    maxLength={16}
                                    autoCapitalize="characters"
                                    onChange={e =>
                                        setCodeInput(
                                            e.target.value.toUpperCase()
                                        )
                                    }
                                    placeholder="초대 코드를 입력해 주세요."
                                    className="text-body1-medium min-w-0 flex-1 border-none bg-transparent outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={isRedeeming}
                                    className="text-body2-semibold text-primary-700 flex-none">
                                    등록
                                </button>
                            </div>
                            <p role="status">{redeemMessage}</p>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    )
}

function CopyLinkButton({
    className,
    onClick
}: {
    className?: string
    onClick?: () => void
}) {
    return (
        <button
            className={`bg-gray-8 flex w-full cursor-pointer items-center justify-center gap-12 rounded-full py-14 pr-16 pl-17 ${className} `}
            onClick={onClick}>
            <ShareIcon strokecolor={COLORS.white} />
            <span className="text-body1-semibold text-gray-1">
                초대 링크 복사하기
            </span>
        </button>
    )
}

function ShareButton({
    className,
    onClick
}: {
    className?: string
    onClick?: () => void
}) {
    return (
        <button
            className={`flex w-full cursor-pointer items-center justify-center gap-12 rounded-full bg-[#FEDC2C] py-14 pr-16 pl-17 ${className} `}
            onClick={onClick}>
            <KakaoIcon aria-hidden="true" />
            <span className="text-body1-semibold text-gray-8">
                초대장 보내러 가기
            </span>
        </button>
    )
}
