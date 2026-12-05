import { CongratsGraphic } from '@/assets/graphics'
import { MutalButton } from '@/components'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { cn } from '@/lib/utils'
import { REGISTER_SCREEN } from './registerScreen'

// 아래 버튼 두 개(주 버튼 56 + 보조 버튼 44 + 간격·여백) 위
const FINISH_TOAST_BOTTOM = '152px'

export function FinishRegisterPage() {
    const navigate = useNavigate()
    const location = useLocation()
    // 취향 저장 실패·초대 코드 등록 결과. 토스트로 띄우면 아래 버튼을 덮고 3초 뒤 사라져 못 읽었다(V-01).
    // 꼭 읽어야 하는 결과라 제목 아래 글로 남긴다.
    const [result] = useState<string | null>(
        () =>
            [
                location.state?.prefsSkipped &&
                    '취향은 저장하지 못했어요. 내 정보 수정에서 다시 골라 주세요.',
                location.state?.referral
            ]
                .filter(Boolean)
                .join(' ') || null
    )
    // 앞 화면에서 넘어온 안내(광고성 정보 수신 결과 등) 토스트가 아래 버튼 두 개를 가리지 않게 그 위로 올린다
    useEffect(() => {
        const root = document.documentElement
        root.style.setProperty('--toast-bottom', FINISH_TOAST_BOTTOM)
        return () => {
            root.style.removeProperty('--toast-bottom')
        }
    }, [])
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
                {result && (
                    <p
                        role="status"
                        className="text-body2-medium text-gray-7 rounded-12 mx-20 bg-white/70 px-16 py-12 text-center break-keep">
                        {result}
                    </p>
                )}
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
        </div>
    )
}
