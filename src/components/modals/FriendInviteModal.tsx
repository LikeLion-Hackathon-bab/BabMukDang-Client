import { parseServerTime } from '@/lib/serverTime'
import { useEffect, useRef, useState } from 'react'
import { useSheetDragClose } from '@/hooks/useSheetDragClose'
import { COLORS } from '@/constants/colors'
import { Share2 } from 'lucide-react'
import { DeleteIcon, ShareIcon } from '@/assets/icons'
import { RandomCouponGraphic } from '@/assets/graphics'

import {
    BaseModal,
    type BaseModalChildrenProps
} from '@/components/modals/BaseModal'
import {
    clearPendingReferralCode,
    inviteLinkOf,
    readPendingReferralCode
} from '@/apis/referral'
import {
    useEnsureReferral,
    useMyReferrals,
    useRedeemReferral,
    useReferralStatus
} from '@/query/referralQuery'
import { invitedStatusLabel, inviteeStatusLabel } from '@/lib/referralStatus'
import { isDefinitiveReferralError } from '@/lib/referralError'
import { EmptyState } from '@/components/shared/EmptyState'

// 받은 코드를 다시 확인하지 않고 쓰는 시간
const FRESH_MS = 30 * 1000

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
            onAccept={onAccept}
            closeOnBack>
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
    // 서버에서 받은 쓸 수 있는 코드와 받은 시각. 초대 코드는 한 명만 쓸 수 있다(이미 쓰이면 CODE_ALREADY_USED)
    const [invite, setInvite] = useState<{
        code: string
        link: string
        at: number
    }>()
    const [codeInput, setCodeInput] = useState(
        () => readPendingReferralCode() ?? ''
    )
    const [redeemMessage, setRedeemMessage] = useState('')
    const { data: referrals } = useMyReferrals()
    const {
        mutateAsync: ensureReferral,
        isPending,
        isError: ensureError
    } = useEnsureReferral()
    // 등록을 한 번만 보내기 위한 표시. isPending 은 다음 렌더에야 바뀌어서 같은 순간 두 번 누르면
    // 둘 다 나가고, 뒤 요청의 "이미 사용된 초대 코드예요."가 성공 안내를 덮었다(G1-06).
    const redeemingRef = useRef(false)
    // 내용이 화면보다 길면 시트 윗부분(닫기 버튼)이 화면 위로 밀려 닫을 수 없었다(카카오톡 인앱처럼 세로가 짧은 화면).
    // 시트 높이를 화면 안으로 묶고 내용만 스크롤, 손잡이·닫기는 늘 보이게, 끌어내려 닫기를 넣는다.
    const sheetRef = useRef<HTMLDivElement>(null)
    const handleRef = useRef<HTMLDivElement>(null)
    const scrollRef = useRef<HTMLDivElement>(null)
    useSheetDragClose({ sheetRef, handleRef, scrollRef, onClose })
    const { mutate: redeem, isPending: isRedeeming } = useRedeemReferral(
        message => {
            redeemingRef.current = false
            clearPendingReferralCode()
            setCodeInput('')
            setRedeemMessage(message)
        },
        (message, error) => {
            redeemingRef.current = false
            // 서버가 코드를 거절했으면(4xx) 링크로 받아 둔 코드를 지운다(열 때마다 같은 실패를 보이지 않게).
            // 망 오류면 남겨 두고 다음에 열 때 다시 등록해 본다
            if (isDefinitiveReferralError(error)) clearPendingReferralCode()
            setRedeemMessage(message)
        }
    )
    const redeemRef = useRef(redeem)
    redeemRef.current = redeem
    // 받기 전에는 목록에 있던 코드(미사용·미만료, 최근 생성 순)를 먼저 보여 준다.
    const now = Date.now()
    const existing = referrals?.data.find(
        item => !item.used && parseServerTime(item.expiresAt).getTime() > now
    )
    const shown =
        invite ??
        (existing
            ? { code: existing.code, link: inviteLinkOf(existing.code) }
            : undefined)

    // 시트를 열면 쓸 수 있는 코드를 받는다. 없으면 서버가 새로 만든다(A-10: '내 초대 코드'가 '-'로 비어 있었다)
    const inviteRef = useRef(invite)
    inviteRef.current = invite
    const prepare = async () => {
        const next = await ensureReferral()
        const fresh = { ...next, at: Date.now() }
        inviteRef.current = fresh
        setInvite(fresh)
        return fresh
    }
    const prepareRef = useRef(prepare)
    prepareRef.current = prepare
    // 시트 내용은 닫혀 있어도 그려져 있다. 실제로 열릴 때(popover toggle)만 받는다
    useEffect(() => {
        const el = sheetRef.current?.closest('[popover]')
        if (!el) return
        const onOpen = () => {
            // 로그인한 채 친구가 보낸 초대 링크를 열었으면 그 코드를 바로 등록한다(E-03).
            // 가입 때 쓴 링크가 이미 쓰였던 사람도 새 링크만 받으면 친구로 이어진다
            const pending = readPendingReferralCode()
            if (pending && !redeemingRef.current) {
                setCodeInput(pending)
                redeemingRef.current = true
                redeemRef.current(pending)
            }
            const current = inviteRef.current
            if (current && Date.now() - current.at < FRESH_MS) return
            prepareRef.current().catch(() => {
                // 아래 '내 초대 코드' 칸에 다시 받기 버튼이 보인다
            })
        }
        const onToggle = (e: Event) => {
            if ((e as ToggleEvent).newState === 'open') onOpen()
        }
        el.addEventListener('toggle', onToggle)
        if (el.matches(':popover-open')) onOpen()
        return () => el.removeEventListener('toggle', onToggle)
    }, [])

    // 복사·공유는 버튼을 누른 그 순간(사용자 동작 안)에 시작해야 한다. 사파리는 서버 응답을 기다린 뒤
    // 부르면 사용자 동작이 아니라며 막는다. 그래서 서버 확인은 복사·공유를 시작한 다음에 한다(E-03).
    // - 복사: ClipboardItem 을 쓸 수 있으면 내용을 약속으로 넘겨 확인한 링크를 복사한다.
    //   못 쓰면 보이는 링크를 바로 복사하고 뒤에서 확인해, 이미 쓰인 코드였으면 새 링크를 받아 두고 다시 복사하라고 한다.
    // - 공유: 보이는 링크로 바로 공유 창을 열고 뒤에서 같은 확인을 한다.
    const isFresh = () => Boolean(invite && Date.now() - invite.at < FRESH_MS)
    const usedNotice = (verb: string) =>
        `앞 링크로 친구가 가입했어요. 새 링크를 다시 ${verb} 주세요.`
    // 뒤에서 확인. 보낸 코드가 이미 쓰였으면 새 코드를 받아 두고 알린다
    const checkUsed = (sentCode: string, verb: string) => {
        prepare()
            .then(next => {
                if (next.code !== sentCode) setMessage(usedNotice(verb))
            })
            .catch(() => {})
    }
    const showFallback = (url: string) => {
        setFallbackUrl(url)
        setMessage('복사하지 못했어요. 아래 링크를 길게 눌러 복사해 주세요.')
    }
    const writeNow = (url: string): Promise<boolean> => {
        let writing: Promise<void>
        try {
            writing = navigator.clipboard.writeText(url)
        } catch (error) {
            writing = Promise.reject(error)
        }
        return writing.then(
            () => {
                setFallbackUrl('')
                setMessage('초대 링크를 복사했어요.')
                return true
            },
            () => {
                showFallback(url)
                return false
            }
        )
    }
    const copyLink = () => {
        const visible = shown
        if (!visible) return
        if (isFresh()) {
            void writeNow(visible.link)
            return
        }
        if (
            typeof ClipboardItem !== 'undefined' &&
            typeof navigator.clipboard?.write === 'function'
        ) {
            let renewed = false
            // 확인을 못 하면(망 오류) 보이는 링크를 그대로 복사한다
            const text = prepare()
                .then(next => {
                    renewed = next.code !== visible.code
                    return next.link
                })
                .catch(() => visible.link)
                .then(link => new Blob([link], { type: 'text/plain' }))
            navigator.clipboard
                .write([new ClipboardItem({ 'text/plain': text })])
                .then(
                    () => {
                        setFallbackUrl('')
                        setMessage(
                            renewed
                                ? '앞 링크로 친구가 가입해서 새 초대 링크를 복사했어요.'
                                : '초대 링크를 복사했어요.'
                        )
                    },
                    () => showFallback(inviteRef.current?.link ?? visible.link)
                )
            return
        }
        void writeNow(visible.link).then(ok => {
            if (ok) checkUsed(visible.code, '복사해')
        })
    }
    const canShare =
        typeof navigator !== 'undefined' &&
        typeof navigator.share === 'function'
    const share = () => {
        if (!navigator.share) return copyLink()
        const visible = shown
        if (!visible) return
        const fresh = isFresh()
        navigator.share({ title: '밥먹댕', url: visible.link }).then(
            () => {
                if (!fresh) checkUsed(visible.code, '공유해')
            },
            error => {
                if (
                    error instanceof DOMException &&
                    error.name === 'AbortError'
                )
                    return
                // 공유 창을 못 열었다. 지금은 사용자 동작 밖이라 복사도 막힐 수 있어 링크를 보여 준다
                setFallbackUrl(visible.link)
                setMessage(
                    '공유하지 못했어요. 아래 링크를 길게 눌러 복사해 주세요.'
                )
            }
        )
    }
    // 코드를 받는 동안·아직 없을 때는 누르지 못하게 한다(눌러도 복사할 링크가 없다)
    const busy = isPending || !shown
    return (
        <div
            ref={sheetRef}
            className="invite-sheet rounded-t-16 flex w-full flex-col bg-white">
            {/* 손잡이 줄: 끌어내리면 닫힌다. 닫기 버튼은 스크롤해도 늘 보인다. 아이콘 16px, 누르는 영역 44px(A4) */}
            <div
                ref={handleRef}
                data-testid="invite-sheet-handle"
                className="relative flex h-32 flex-none touch-none items-start justify-center pt-8">
                <span
                    aria-hidden="true"
                    className="bg-gray-3 h-4 w-36 rounded-full"
                />
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute top-2 right-6 flex min-h-44 min-w-44 items-center justify-center"
                    aria-label="닫기">
                    <DeleteIcon strokecolor={COLORS.gray5} />
                </button>
            </div>
            <div
                ref={scrollRef}
                data-testid="invite-sheet-body"
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-20 pt-4"
                style={{
                    paddingBottom: 'calc(40px + env(safe-area-inset-bottom))'
                }}>
                <div className="flex w-full flex-col items-center gap-23">
                    <span
                        id={titleId}
                        className="text-title1-semibold text-gray-8 text-center">
                        친구 초대해서 랜덤 쿠폰 받고
                        <br />
                        같이 밥 먹어요!
                    </span>
                    {/* 보상 조건: 가입만으로는 주지 않고 친구의 첫 밥 인증 뒤에 둘 다 받는다 */}
                    <p className="text-body2-medium text-gray-6 -mt-12 text-center">
                        친구가 가입하고 첫 밥 인증을 하면 둘 다 쿠폰을 받아요.
                    </p>
                    <div className="flex w-full flex-col items-center gap-30">
                        <RandomCouponGraphic />
                        {/* 시안: 그림 아래 검정 "초대 링크 복사하기"와 노랑 "초대장 보내러 가기" 두 버튼.
                            노랑 버튼은 카카오톡이 아니라 휴대폰 공유 창을 연다. 카카오 색·로고를 쓰면 카카오톡으로
                            보내진다고 오해하고, 카카오 브랜드 규정도 카카오 기능이 아닌 곳에 로고를 쓰지 말라고 한다.
                            그래서 보조 버튼(테두리) 모양과 하는 일 그대로의 이름으로 바꿨다(DS-9) */}
                        <div className="flex w-full flex-col gap-10">
                            <CopyLinkButton
                                busy={busy}
                                onClick={copyLink}
                            />
                            {/* 공유 창이 없는 브라우저(PC 크롬·파이어폭스 등)에서는 복사와 같은 일만 하니 숨긴다 */}
                            {canShare && (
                                <ShareButton
                                    busy={busy}
                                    onClick={share}
                                />
                            )}
                            {/* 초대 코드는 한 명만 쓸 수 있다. 같은 링크를 여러 친구에게 보내면 두 번째부터 등록이 안 됐다(E-03) */}
                            <p className="text-caption-medium text-gray-6 text-center break-keep">
                                링크 하나로 한 명이 가입할 수 있어요. 친구가
                                가입하면 다음 복사 때 새 링크가 나와요.
                            </p>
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
                            {!shown && ensureError && !isPending ? (
                                // 코드를 못 받은 것을 빈 값과 구별한다(CE-28)
                                <button
                                    type="button"
                                    className="text-body2-medium text-gray-6 min-h-44"
                                    onClick={() => prepare().catch(() => {})}>
                                    코드를 받지 못했어요. 다시 받기
                                </button>
                            ) : (
                                <span
                                    className="text-body1-semibold text-primary-700"
                                    aria-label="내 초대 코드 값">
                                    {shown?.code ?? '받는 중…'}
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
                                {/* 누르는 곳을 옆으로 10px 넓힌다. 입력칸과 간격이 10px 이라 더 넓히면 입력칸을 가린다 */}
                                <button
                                    type="submit"
                                    disabled={isRedeeming}
                                    className="text-body2-semibold text-primary-700 relative flex-none before:absolute before:-inset-x-10 before:-inset-y-12 before:content-['']">
                                    등록
                                </button>
                            </div>
                            <p role="status">{redeemMessage}</p>
                        </form>
                        <ReferralStatusSection />
                    </div>
                </div>
            </div>
        </div>
    )
}

// 초대 현황: 내 코드로 가입한 친구와 보상 상태, 내가 받은 초대
function ReferralStatusSection() {
    const { data, isError, refetch } = useReferralStatus()
    if (isError)
        return (
            <button
                type="button"
                className="text-body2-medium text-gray-6 min-h-44 self-start"
                onClick={() => refetch()}>
                초대 현황을 불러오지 못했어요. 다시 불러오기
            </button>
        )
    const status = data?.data
    // 옛 서버나 다른 응답 모양이 와도 모달 전체가 깨지지 않게 현황만 숨긴다
    if (!status || !Array.isArray(status.invitees)) return null
    return (
        <section
            aria-labelledby="referral-status-title"
            className="border-gray-2 flex w-full flex-col gap-8 border-t pt-16">
            <div className="flex items-center justify-between">
                <h3
                    id="referral-status-title"
                    className="text-body2-semibold text-gray-8">
                    초대 현황
                </h3>
                <span className="text-caption-medium text-gray-5">
                    초대 보상 {status.inviterRewardedCount}/
                    {status.inviterRewardLimit}
                </span>
            </div>
            {status.invited && (
                <p className="text-caption-medium text-gray-6">
                    {invitedStatusLabel(status.invited)}
                </p>
            )}
            {status.invitees.length === 0 ? (
                <EmptyState
                    size="inline"
                    className="items-start text-left"
                    title="아직 내 코드로 가입한 친구가 없어요."
                />
            ) : (
                <ul className="flex flex-col gap-6">
                    {status.invitees.map(item => (
                        <li
                            key={item.memberId}
                            className="flex items-center justify-between gap-8">
                            <span className="text-body2-medium text-gray-8 min-w-0 truncate">
                                {item.userName}
                            </span>
                            <span
                                className={`text-caption-medium flex-none ${item.status === 'REWARDED' ? 'text-primary-700' : 'text-gray-5'}`}>
                                {inviteeStatusLabel(
                                    item,
                                    status.inviterRewardedCount >=
                                        status.inviterRewardLimit
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

function CopyLinkButton({
    className,
    onClick,
    busy
}: {
    className?: string
    onClick?: () => void
    busy?: boolean
}) {
    return (
        <button
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            className={`bg-gray-8 flex w-full cursor-pointer items-center justify-center gap-12 rounded-full py-14 pr-16 pl-17 disabled:cursor-default disabled:opacity-60 ${className} `}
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
    onClick,
    busy
}: {
    className?: string
    onClick?: () => void
    busy?: boolean
}) {
    return (
        <button
            type="button"
            disabled={busy}
            aria-busy={busy || undefined}
            className={`border-gray-3 flex w-full cursor-pointer items-center justify-center gap-12 rounded-full border bg-white py-13 pr-16 pl-17 disabled:cursor-default disabled:opacity-60 ${className} `}
            onClick={onClick}>
            {/* 복사 버튼의 고리 아이콘과 구분되는 공유 아이콘(lucide, ISC) */}
            <Share2
                aria-hidden="true"
                className="text-gray-8 size-20"
                strokeWidth={1.8}
            />
            <span className="text-body1-semibold text-gray-8">
                다른 앱으로 공유하기
            </span>
        </button>
    )
}
