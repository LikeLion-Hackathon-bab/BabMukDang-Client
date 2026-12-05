import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useBottomNav, useHeader } from '@/hooks'
import { useAuthStore } from '@/store'
import { apiErrorOf } from '@/lib/serverCopy'
import { clearResumePath, rememberResumePath } from '@/lib/resumeAfterLogin'
import {
    getWithdrawalPreview,
    withdraw,
    WITHDRAWAL_REASONS,
    type WithdrawalPreview,
    type WithdrawalReason
} from '@/apis/withdrawal'
import { forgetPushToken } from '@/apis/push'
import { clearPendingReferralCode } from '@/apis/referral'
import { kakaoLoginUrl } from './kakaoLoginUrl'
import { buttonClass } from '@/components/shared/buttonStyle'

export const WITHDRAW_PATH = '/settings/withdraw'
export const WITHDRAWN_NOTICE =
    '탈퇴했어요. 그동안 밥먹댕을 써 주셔서 고마워요.'

/** 탈퇴하면 생기는 일. 숫자가 0인 항목은 뺀다. */
export function withdrawalEffects(p: WithdrawalPreview): string[] {
    const lines: string[] = [
        '이름·사진·소개·취향·알레르기 정보가 바로 지워지고 되돌릴 수 없어요.'
    ]
    if (p.articles > 0)
        lines.push(
            `식사 인증 글 ${p.articles}개와 거기 달린 댓글·좋아요가 지워져요.`
        )
    if (p.openPosts > 0)
        lines.push(`모집 중인 공고 ${p.openPosts}개가 마감돼요.`)
    if (p.joinedRooms > 0)
        lines.push(`참여 중인 대기실·초대 ${p.joinedRooms}개에서 나가요.`)
    if (p.upcomingMeetings > 0)
        lines.push(
            `확정된 약속 ${p.upcomingMeetings}개는 남고, 함께하는 사람에게 '탈퇴한 회원'으로 보여요. 못 간다면 먼저 알려 주세요.`
        )
    if (p.unusedCoupons > 0)
        lines.push(`쓰지 않은 쿠폰 ${p.unusedCoupons}장이 사라져요.`)
    if (p.friends > 0) lines.push(`친구 ${p.friends}명과 연결이 끊겨요.`)
    lines.push("다른 사람 글에 단 댓글은 '탈퇴한 회원' 이름으로 남아요.")
    lines.push('같은 카카오 계정으로 다시 가입하면 새 계정으로 시작해요.')
    return lines
}

export function WithdrawPage() {
    const { setTitle, resetHeader } = useHeader()
    // 뒤로 가기가 있는 하위 화면이라 하단 내비를 숨긴다(알림 화면과 같음)
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    const navigate = useNavigate()
    const cache = useQueryClient()
    const clearSession = useAuthStore(state => state.logout)
    const [reason, setReason] = useState<WithdrawalReason | undefined>()
    const [agreed, setAgreed] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [needReauth, setNeedReauth] = useState(false)

    useEffect(() => {
        setTitle('회원 탈퇴')
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
    }, [])

    const preview = useQuery({
        queryKey: ['withdrawal-preview'],
        queryFn: getWithdrawalPreview,
        select: r => r.data,
        staleTime: 0
    })

    const done = () => {
        clearResumePath()
        // 서버는 탈퇴 때 푸시 토큰을 지운다. 이 기기에 남은 표시와 받아 둔 초대 코드도 지운다
        clearPendingReferralCode()
        forgetPushToken()
        clearSession()
        cache.clear()
        navigate('/login', {
            replace: true,
            state: { notice: WITHDRAWN_NOTICE }
        })
    }

    const { mutate, isPending } = useMutation({
        mutationFn: () => withdraw(reason),
        onSuccess: done,
        onError: e => {
            const { status, code } = apiErrorOf(e)
            // 응답을 못 받고 다시 눌렀는데 이미 탈퇴됐으면 탈퇴한 것으로 본다
            if (code === 'MEMBER_WITHDRAWN') return done()
            if (code === 'REAUTH_REQUIRED') {
                setNeedReauth(true)
                setError('안전을 위해 다시 로그인한 뒤 탈퇴해 주세요.')
                return
            }
            if (code === 'DEMO_ACCOUNT_CANNOT_WITHDRAW')
                return setError('시연 계정은 탈퇴할 수 없어요.')
            setError(
                status === undefined
                    ? '인터넷 연결을 확인한 뒤 다시 시도해 주세요. 아직 탈퇴되지 않았어요.'
                    : '탈퇴하지 못했어요. 잠시 후 다시 시도해 주세요. 아직 탈퇴되지 않았어요.'
            )
        }
    })

    if (preview.isLoading)
        return (
            <p className="text-body2-medium text-gray-5 py-40 text-center">
                불러오는 중…
            </p>
        )
    if (preview.isError || !preview.data)
        return (
            <div className="flex flex-col items-center gap-12 py-40">
                <p className="text-body2-medium text-gray-6">
                    탈퇴 안내를 불러오지 못했어요.
                </p>
                <button
                    type="button"
                    className="text-body2-medium text-primary-700 min-h-44 px-12 underline"
                    onClick={() => preview.refetch()}>
                    다시 불러오기
                </button>
            </div>
        )

    const p = preview.data
    const reauth = needReauth || p.reauthRequired

    return (
        <div className="flex flex-col gap-24 pt-8 pb-40">
            <section aria-labelledby="withdraw-effects">
                <h2
                    id="withdraw-effects"
                    className="text-title2-semibold text-black">
                    탈퇴하기 전에 확인해 주세요
                </h2>
                <ul className="text-body2-medium text-gray-7 mt-12 flex list-disc flex-col gap-8 pl-20">
                    {withdrawalEffects(p).map(line => (
                        <li key={line}>{line}</li>
                    ))}
                </ul>
            </section>

            {p.demoAccount ? (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6 rounded-12 bg-white p-16">
                    시연 계정은 여러 사람이 함께 써서 탈퇴할 수 없어요.
                </p>
            ) : (
                <>
                    <fieldset className="flex flex-col gap-4">
                        <legend className="text-body1-semibold mb-8 text-black">
                            떠나는 이유를 알려 주세요 (선택)
                        </legend>
                        {WITHDRAWAL_REASONS.map(r => (
                            <label
                                key={r.code}
                                className="text-body2-medium flex min-h-44 items-center gap-12 text-black">
                                <input
                                    type="radio"
                                    name="withdraw-reason"
                                    value={r.code}
                                    checked={reason === r.code}
                                    onChange={() => setReason(r.code)}
                                    className="accent-primary-main h-20 w-20"
                                />
                                {r.label}
                            </label>
                        ))}
                    </fieldset>

                    <label className="text-body2-medium rounded-12 flex min-h-44 items-start gap-12 bg-white p-16 text-black">
                        <input
                            type="checkbox"
                            checked={agreed}
                            onChange={e => setAgreed(e.target.checked)}
                            className="accent-primary-main mt-2 h-20 w-20 shrink-0"
                        />
                        안내를 모두 확인했고, 지워진 정보는 되돌릴 수 없다는
                        것을 알아요.
                    </label>

                    {error && (
                        <p
                            role="alert"
                            className="text-body2-medium text-primary-700">
                            {error}
                        </p>
                    )}

                    {reauth ? (
                        <div className="flex flex-col gap-8">
                            <p className="text-caption-regular text-gray-6">
                                다른 사람이 내 휴대폰으로 탈퇴하지 못하게, 최근
                                10분 안에 로그인한 경우에만 탈퇴할 수 있어요.
                            </p>
                            <a
                                href={kakaoLoginUrl()}
                                onClick={() =>
                                    rememberResumePath(WITHDRAW_PATH)
                                }
                                className="text-body1-semibold text-gray-8 flex min-h-52 items-center justify-center rounded-full bg-[#FEDC2C]">
                                카카오로 다시 로그인
                            </a>
                        </div>
                    ) : (
                        <button
                            type="button"
                            disabled={!agreed || isPending}
                            onClick={() => {
                                setError(null)
                                mutate()
                            }}
                            // 동의 전에는 고정 회색, 처리 중에는 색을 둔다(DS-19)
                            className={buttonClass({
                                color: 'primary',
                                size: 'lg',
                                off: !agreed
                            })}>
                            {isPending ? '탈퇴하는 중…' : '탈퇴하기'}
                        </button>
                    )}
                </>
            )}
            <button
                type="button"
                onClick={() => navigate('/settings')}
                className="text-body2-medium text-gray-6 min-h-44">
                탈퇴하지 않을래요
            </button>
        </div>
    )
}
