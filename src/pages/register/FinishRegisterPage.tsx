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
                'bg-primary-200 flex flex-col items-center justify-between pb-40'
            )}>
            <div></div>
            <div className="flex flex-col items-center gap-28">
                <CongratsGraphic />
                <span className="text-title2-semibold text-gray-8">
                    맛있는 시간 보내세요!
                </span>
            </div>
            <MutalButton
                text="친구 추가하러 가기"
                onClick={() => {
                    // 시안 2139:11809 "친구 추가하러 가기": 친구 목록은 매칭 > 초대장 탭에 있다.
                    navigate('/matching?tab=invitation', { replace: true })
                }}
                hasArrow={true}
            />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
