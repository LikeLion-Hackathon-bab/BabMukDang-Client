import { parseServerTime } from '@/lib/serverTime'
import { useState } from 'react'
import { COLORS } from '@/constants/colors'
import { DeleteIcon, ShareIcon } from '@/assets/icons'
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
    const [invite, setInvite] = useState<{ code: string; link: string }>()
    const [codeInput, setCodeInput] = useState(
        () => readPendingReferralCode() ?? ''
    )
    const [redeemMessage, setRedeemMessage] = useState('')
    const { data: referrals } = useMyReferrals()
    const { mutateAsync: ensureReferral, isPending } = useEnsureReferral()
    const { mutate: redeem, isPending: isRedeeming } = useRedeemReferral(() => {
        clearPendingReferralCode()
        setCodeInput('')
        setRedeemMessage('초대 코드를 등록했어요.')
    }, setRedeemMessage)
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
            setMessage('초대 링크를 만들지 못했어요. 다시 시도해 주세요.')
            return
        }
        try {
            await navigator.clipboard.writeText(url)
            setMessage('초대 링크를 복사했어요.')
        } catch {
            setMessage(url)
        }
    }
    const share = async () => {
        if (!navigator.share) return copyLink()
        let url: string
        try {
            url = await getLink()
        } catch {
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
                        친구에게 밥먹댕을 공유해요
                    </span>
                    <div className="flex w-full flex-col items-center gap-30">
                        <RandomCouponGraphic />
                        <div className="flex w-full flex-col gap-10">
                            <div className="flex items-center justify-between">
                                <span className="text-body2-semibold text-gray-8">
                                    내 초대 코드
                                </span>
                                <span
                                    className="text-body1-semibold text-primary-main"
                                    aria-label="내 초대 코드 값">
                                    {shown?.code ?? '-'}
                                </span>
                            </div>
                            <CopyLinkButton
                                onClick={isPending ? undefined : copyLink}
                            />
                            <ShareButton
                                onClick={isPending ? undefined : share}
                            />
                            <p role="status">{message}</p>
                        </div>
                        {/* 받은 초대 코드 등록(Spring POST /api/v1/referrals/redeem) */}
                        <form
                            className="flex w-full flex-col gap-8"
                            onSubmit={e => {
                                e.preventDefault()
                                const code = codeInput.trim()
                                if (!code || isRedeeming) return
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
                                    placeholder="초대 코드를 입력해주세요."
                                    className="text-body1-medium min-w-0 flex-1 border-none bg-transparent outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={isRedeeming}
                                    className="text-body2-semibold text-primary-main flex-none">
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
            <ShareIcon strokecolor={COLORS.gray8} />
            <span className="text-body1-semibold text-gray-8">공유하기</span>
        </button>
    )
}
