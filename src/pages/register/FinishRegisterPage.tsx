import { CongratsGraphic } from '@/assets/graphics'
import { ActionToast, MutalButton } from '@/components'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { REGISTER_SCREEN } from './registerScreen'

export function FinishRegisterPage() {
    const navigate = useNavigate()
    const location = useLocation()
    const [toast, setToast] = useState<string | null>(
        () =>
            [
                location.state?.prefsSkipped &&
                    '취향은 저장하지 못했어요. 내 정보 수정에서 다시 골라 주세요.',
                location.state?.referral
            ]
                .filter(Boolean)
                .join(' ') || null
    )
    return (
        // 시안 2329:14223: 화면 전체 분홍 바탕(#FFE2D9 = 토큰 primary-200).
        <div
            className={cn(
                REGISTER_SCREEN,
                'bg-primary-200 flex flex-col items-center justify-between pb-24'
            )}>
            <div></div>
            <div className="flex flex-col items-center gap-28">
                <CongratsGraphic />
                <span className="text-title2-semibold text-gray-8">
                    맛있는 시간 보내세요!
                </span>
            </div>
            <div className="flex w-full flex-col items-center gap-8">
                <MutalButton
                    text="친구 추가하러 가기"
                    onClick={() => {
                        // 시안 2139:11809 "친구 추가하러 가기": 친구 목록은 매칭 > 초대장 탭에 있다.
                        navigate('/matching?tab=invitation', { replace: true })
                    }}
                    hasArrow={true}
                />
                {/* 친구 없이 먼저 써 보려는 사람의 길(A-06). 주 버튼보다 약하게, 뒤로 가기로 완료 화면에 오지 않게 replace */}
                <button
                    type="button"
                    onClick={() => navigate('/', { replace: true })}
                    className="text-body1-medium text-gray-7 min-h-44 px-16 underline-offset-4 hover:underline">
                    먼저 둘러볼게요
                </button>
            </div>
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
