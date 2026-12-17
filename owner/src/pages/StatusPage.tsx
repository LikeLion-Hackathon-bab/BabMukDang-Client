import { Link } from 'react-router-dom'
import { buttonClass } from '@/components/shared/buttonStyle'
import { formatServerDateTime } from '@/lib/serverTime'
import type { OwnerMe } from '@owner/apis/owner'
import { PlainLayout } from '@owner/components/OwnerLayout'
import { ownerLogout } from '@owner/lib/logout'

// 승인 전 화면: 확인 중 · 반려 · 정지
export function StatusPage({
    me,
    onRefresh
}: {
    me: OwnerMe
    onRefresh: () => void
}) {
    const app = me.application
    const name = me.merchant?.name
    return (
        <PlainLayout title="밥먹댕 사장님">
            <section className="flex flex-col gap-16 pt-24">
                {me.state === 'PENDING' && (
                    <>
                        <h2 className="text-title2-bold text-gray-8">
                            확인하고 있어요
                        </h2>
                        <p className="text-body2-medium text-gray-6 break-keep">
                            {name ? `${name} ` : ''}신청을 받았어요. 사업자
                            정보를 확인한 뒤 결과를 이 화면에 보여 드려요. 보통
                            1~2일 걸려요.
                        </p>
                        <button
                            type="button"
                            onClick={onRefresh}
                            className={buttonClass({ color: 'weak' })}>
                            결과 다시 보기
                        </button>
                    </>
                )}
                {me.state === 'REJECTED' && (
                    <>
                        <h2 className="text-title2-bold text-gray-8">
                            신청이 거절됐어요
                        </h2>
                        <div className="rounded-12 bg-gray-1 flex flex-col gap-6 p-16">
                            <p className="text-caption-medium text-gray-5">
                                거절 이유
                            </p>
                            <p className="text-body2-medium text-gray-8 break-keep whitespace-pre-line">
                                {app?.decisionReason ||
                                    '이유가 적혀 있지 않아요. 문의해 주세요.'}
                            </p>
                            {app?.decidedAt && (
                                <p className="text-caption-medium text-gray-5">
                                    {formatServerDateTime(app.decidedAt)}
                                </p>
                            )}
                        </div>
                        <p className="text-body2-medium text-gray-6 break-keep">
                            내용을 고쳐 다시 신청할 수 있어요.
                        </p>
                        <Link
                            to="/apply"
                            className={buttonClass({ size: 'lg' })}>
                            다시 신청하기
                        </Link>
                    </>
                )}
                {me.state === 'SUSPENDED' && (
                    <>
                        <h2 className="text-title2-bold text-gray-8">
                            가게가 이용 정지됐어요
                        </h2>
                        <p className="text-body2-medium text-gray-6 break-keep">
                            지금은 소식을 올리거나 쿠폰을 승인할 수 없고, 올린
                            소식도 손님에게 보이지 않아요. 자세한 내용은 문의해
                            주세요.
                        </p>
                    </>
                )}
                <div className="mt-16 flex flex-col gap-8">
                    <Link
                        to="/inquiry"
                        className={buttonClass({ color: 'weak' })}>
                        문의하기
                    </Link>
                    <button
                        type="button"
                        onClick={() => void ownerLogout()}
                        className="text-body2-medium text-gray-6 min-h-44 underline">
                        로그아웃
                    </button>
                </div>
            </section>
        </PlainLayout>
    )
}
