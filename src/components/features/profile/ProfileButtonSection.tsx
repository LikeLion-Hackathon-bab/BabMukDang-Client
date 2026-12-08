import { ArrowForwardIcon } from '@/assets/icons'
import { Link, useNavigate } from 'react-router-dom'
import { ModalTrigger } from '@/components/shared/ModalTrigger'
import { ChallengeButton } from './ChallengeButton'
import { useMerchantMe } from '@/query/merchantQuery'

export function ProfileButtonSection({
    friends,
    completedMeetings,
    uncompletedMeetings,
    challengeCount
}: {
    // 불러오지 못하면 null을 받아 0 대신 '-'를 보여 준다(CE-22).
    friends: number | null
    completedMeetings: number | null
    uncompletedMeetings: number | null
    challengeCount: number | null
}) {
    const navigate = useNavigate()
    // 가맹점 직원에게만 쿠폰 확인 메뉴를 보인다(직원이 아니면 403)
    const merchant = useMerchantMe()
    return (
        <section className="flex flex-col gap-10 pt-10">
            {/* 친구, 밥약 관리 버튼 */}
            <div className="flex w-full justify-between gap-12">
                <button
                    type="button"
                    onClick={() => navigate('/matching?tab=invitation')}
                    className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        친구
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {friends ?? '-'}
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/meeting?filter=past')}
                    className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        지난 밥약
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {completedMeetings ?? '-'}
                    </span>
                </button>
                <button
                    type="button"
                    onClick={() => navigate('/meeting?filter=recent')}
                    className="rounded-12 flex w-full flex-col items-center gap-8 bg-white py-8">
                    <span className="text-body2-semibold text-gray-8 text-center text-nowrap">
                        예정 밥약
                    </span>
                    <span className="text-body2-semibold text-gray-6">
                        {uncompletedMeetings ?? '-'}
                    </span>
                </button>
            </div>

            {/* 친구 초대하기 */}
            <ModalTrigger
                forId="friend-invite-notify-modal"
                className="rounded-12 bg-primary-100 border-primary-400 flex items-center justify-between border px-16 py-18">
                <span className="text-body1-semibold text-gray-8">
                    친구 초대하기
                </span>
                <div className="flex items-center gap-4">
                    <span className="text-caption-medium text-gray-5">
                        밥먹댕 링크 공유
                    </span>
                    <ArrowForwardIcon />
                </div>
            </ModalTrigger>

            {/* 챌린지 */}
            <ChallengeButton challengeCount={challengeCount} />

            {/* 쿠폰 보관함 */}
            <Link
                to="/coupon"
                className="rounded-12 flex items-center justify-between bg-white px-16 py-18">
                <span className="text-body1-semibold text-gray-8">
                    쿠폰 보관함
                </span>
                <ArrowForwardIcon />
            </Link>

            {/* 내 식사 통계 */}
            <Link
                to="/my-stats"
                className="rounded-12 flex items-center justify-between bg-white px-16 py-18">
                <span className="text-body1-semibold text-gray-8">
                    내 식사 통계
                </span>
                <ArrowForwardIcon aria-hidden="true" />
            </Link>
            {merchant.isSuccess && (
                <Link
                    to="/merchant"
                    className="rounded-12 flex items-center justify-between bg-white px-16 py-18">
                    <span className="text-body1-semibold text-gray-8">
                        가맹점 쿠폰 확인
                    </span>
                    <ArrowForwardIcon aria-hidden="true" />
                </Link>
            )}

            {/* 지난 밥 인증 내역 */}
            <Link
                to="/bob-check-history"
                className="rounded-12 flex items-center justify-between bg-white px-16 py-18">
                <span className="text-body1-semibold text-gray-8">
                    지난 밥 인증 내역
                </span>
                <ArrowForwardIcon />
            </Link>
        </section>
    )
}
