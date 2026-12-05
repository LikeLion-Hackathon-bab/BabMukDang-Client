import {
    ChallengeDay0,
    ChallengeDay1,
    ChallengeDay2,
    ChallengeDay3,
    ChallengeDay4,
    ChallengeDay5,
    ChallengeDay6,
    ChallengeDay7,
    RandomCouponGraphic
} from '@/assets/graphics'
import { ActionToast, MutalButton } from '@/components'
import { useHeader } from '@/hooks'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { useClaimChallengeReward, useMyChallenge } from '@/query/challengeQuery'
import { weekRewardBox } from '@/lib/challengeReward'
import {
    CHALLENGE_PROOF_RULE,
    CHALLENGE_RULE,
    challengeStatusLine,
    challengeStreak
} from '@/lib/challengeStreak'

export function ChallengePage() {
    const { setTitle, resetHeader } = useHeader()
    useEffect(() => {
        setTitle('챌린지')
        return () => {
            resetHeader()
        }
    }, [])
    const navigate = useNavigate()
    const { data: challenge, isLoading, isError, refetch } = useMyChallenge()
    const [toast, setToast] = useState<string | null>(null)
    const [claimed, setClaimed] = useState(false)
    const { mutate: claim, isPending } = useClaimChallengeReward(
        () => {
            setClaimed(true)
            setToast('쿠폰을 받았어요! 쿠폰 보관함에서 확인해 보세요.')
        },
        e => {
            const status = isAxiosError(e) ? e.response?.status : undefined
            const code = isAxiosError(e)
                ? (e.response?.data as { code?: string } | undefined)?.code
                : undefined
            if (code === 'REWARD_OUT_OF_STOCK') {
                // 재고가 없을 뿐 받은 것이 아니다. 받기 상자는 그대로 둔다
                setToast(
                    '보상 쿠폰이 모두 나갔어요. 다음에 다시 도전해 주세요.'
                )
            } else if (status === 409) {
                setClaimed(true)
                setToast('이미 받은 쿠폰이에요.')
            } else if (status === 400) {
                setToast('아직 챌린지를 달성하지 않았어요.')
            } else {
                setToast('쿠폰을 받지 못했어요. 다시 시도해 주세요.')
            }
        }
    )
    // 보상은 7일 연속이라 그림도 연속 일수로 보인다(E-16). 최근 7일 중 올린 날 수(completed)로 보이면
    // 하루 빠진 뒤 6/7 에 멈춰도 이유를 알 수 없었다.
    const week = challenge?.data.week
    const streak = challengeStreak(week?.days)
    const currentDay = streak.streak
    const reward = weekRewardBox(challenge?.data, claimed)
    const challengDays: Record<number, React.ReactNode> = {
        0: <ChallengeDay0 className="h-full w-full max-w-800" />,
        1: <ChallengeDay1 className="h-full w-full max-w-800" />,
        2: <ChallengeDay2 className="h-full w-full max-w-800" />,
        3: <ChallengeDay3 className="h-full w-full max-w-800" />,
        4: <ChallengeDay4 className="h-full w-full max-w-800" />,
        5: <ChallengeDay5 className="h-full w-full max-w-800" />,
        6: <ChallengeDay6 className="h-full w-full max-w-800" />,
        7: <ChallengeDay7 className="h-full w-full max-w-800" />
    }
    return (
        <div className="flex h-full flex-col items-start justify-between pt-28 pb-24">
            <ChallengeHeader />
            <div
                className="flex w-full flex-col items-center justify-center"
                aria-label={
                    week
                        ? `밥 인증 연속 ${currentDay}/${week.goal}일`
                        : undefined
                }>
                {isError ? (
                    <button
                        type="button"
                        className="text-body2-medium text-gray-6"
                        onClick={() => refetch()}>
                        챌린지를 불러오지 못했어요. 다시 불러오기
                    </button>
                ) : isLoading ? (
                    <span className="text-body2-medium text-gray-5">
                        챌린지를 불러오는 중…
                    </span>
                ) : (
                    <>
                        {challengDays[currentDay]}
                        <p
                            role="status"
                            className="text-body1-semibold text-gray-8 mt-12 text-center break-keep">
                            {challengeStatusLine(streak, reward.claimed)}
                        </p>
                    </>
                )}
            </div>
            <div className="flex w-full flex-col items-center justify-center gap-20">
                <MutalButton
                    text="밥 인증하러 가기"
                    onClick={() => navigate('/')}
                    hasArrow={true}
                />
                {/* 챌린지 완료 박스 */}
                {reward.show && (
                    <ChallengeCompleteBox
                        claimed={reward.claimed}
                        disabled={isPending}
                        onClaim={() => {
                            if (isPending || reward.claimed) return
                            claim('WEEK')
                        }}
                        onOpenCoupons={() => navigate('/coupon')}
                    />
                )}
            </div>
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
const ChallengeHeader = () => {
    return (
        <div className="flex flex-col gap-8">
            <span className="text-title2-semibold">
                <span className="text-primary-700">밥 인증 챌린지</span>
                <span className="text-black">
                    를 완료하고
                    <br />
                    쿠폰 받아 가세요!
                </span>
            </span>
            {/* 규칙을 화면에 적는다(E-16). 연속·끊김·인정되는 글 */}
            <ul className="text-caption-medium text-gray-6 flex list-disc flex-col gap-2 pl-16 break-keep">
                <li>{CHALLENGE_RULE}</li>
                <li>{CHALLENGE_PROOF_RULE}</li>
            </ul>
        </div>
    )
}

const ChallengeCompleteBox = ({
    claimed,
    disabled,
    onClaim,
    onOpenCoupons
}: {
    claimed: boolean
    disabled: boolean
    onClaim: () => void
    onOpenCoupons: () => void
}) => {
    return (
        <div className="rounded-12 shadow-drop-1 flex w-full items-center justify-between gap-20 bg-white px-18 py-23">
            <RandomCouponGraphic className="h-96 w-122" />
            <div className="flex flex-grow flex-col items-center justify-center gap-8">
                <span className="text-body2-medium text-gray-8 text-center">
                    이번 주 챌린지 목표를
                    <br />
                    달성했어요!
                </span>
                <button
                    type="button"
                    disabled={disabled}
                    onClick={claimed ? onOpenCoupons : onClaim}
                    className="bg-gray-1 flex w-full items-center justify-center py-5">
                    {claimed ? '쿠폰 보관함 보기' : '쿠폰 받기'}
                </button>
            </div>
        </div>
    )
}
