import { useEffect, useState } from 'react'
import { useSocket } from '@/contexts/SocketContext'
import { COLORS } from '@/constants/colors'
import { useLocation, useNavigate } from 'react-router-dom'
import {
    DEFAULT_READY_BUTTON_LABEL,
    readyButtonLabelMap
} from '@/constants/onboardingRoute'
import { allRecentMenusEmpty } from '@/lib/roomStep'

/** 모두 준비한 뒤 다음 단계로 넘어가기까지 기다리는 초. Socket READY_COUNTDOWN_MS(2000)와 같아야 한다 */
const READY_COUNTDOWN_SEC = 2

export function OnboardingButton() {
    const {
        socket,
        readyCount,
        participantCount,
        stage,
        isSelfReady,
        setIsSelfReady,
        withSeq,
        initialState
    } = useSocket()
    const [countDown, setCountDown] = useState(READY_COUNTDOWN_SEC)
    const navigate = useNavigate()
    const { pathname } = useLocation()
    // 주소의 두 번째 조각이 화면 단계다. 소켓 stage 보다 먼저 바뀌어 화면 제목과 같이 움직인다
    const routeStage = pathname.split('/')[2] ?? stage
    // 뺄 메뉴가 없으면 고를 것이 없으니 '다음으로'(C-RM2)
    const label =
        routeStage === 'exclude-menu' && allRecentMenusEmpty(initialState)
            ? '다음으로'
            : (readyButtonLabelMap[routeStage] ?? DEFAULT_READY_BUTTON_LABEL)
    const allReady = participantCount > 0 && readyCount === participantCount
    useEffect(() => {
        if (!isSelfReady) {
            setCountDown(READY_COUNTDOWN_SEC)
            return
        }
        if (readyCount !== participantCount) {
            return
        }
        if (readyCount === participantCount) {
            const interval = setInterval(() => {
                setCountDown(prev => {
                    if (prev === 0) {
                        return 0
                    }
                    return prev - 1
                })
            }, 1000)
            return () => clearInterval(interval)
        }
    }, [readyCount, participantCount, isSelfReady])

    const onClickReady = () => {
        if (!socket?.connected) return
        const next = !isSelfReady
        // 새로운 상태 값으로 소켓 이벤트 발생
        socket?.emit('ready-state', withSeq({ isReady: next }))

        // 완료 화면의 버튼은 '홈으로 가기'다(17번 N8). 준비 신호는 그대로 보내 방 정리를 돕는다
        if (stage === 'finish') {
            navigate('/')
        }
        setIsSelfReady(next)
    }
    return (
        <>
            {/* 대기실은 버튼 위에 준비한 인원을 늘 보인다(시안 '현재 대기중인 친구 1/3') */}
            {routeStage === 'waiting' && participantCount > 0 && (
                <p
                    aria-live="polite"
                    aria-atomic="true"
                    className="text-body2-semibold text-primary-700 absolute -top-30 left-0 w-full text-center">
                    현재 대기중인 친구 {readyCount}/{participantCount}
                </p>
            )}
            <button
                disabled={!socket?.connected}
                onClick={onClickReady}
                className="relative h-full w-full overflow-hidden rounded-full border-0 p-0"
                style={{ backgroundColor: COLORS.gray2 }}>
                <span
                    className="absolute top-0 left-0 h-full rounded-full transition-all duration-300"
                    style={{
                        width:
                            participantCount > 0
                                ? `${(readyCount / participantCount) * 100}%`
                                : '0%',
                        backgroundColor: allReady
                            ? COLORS.primary500
                            : COLORS.primary300, // darker blue for filled part
                        zIndex: 1
                    }}
                />
                <span
                    className={`relative z-10 flex w-full items-center justify-center ${
                        isSelfReady
                            ? 'text-body1-semibold'
                            : 'text-title2-semibold'
                    }`}>
                    {isSelfReady
                        ? `${readyCount}/${participantCount}명 준비 완료 ${readyCount === participantCount ? `(${countDown}초 후 이동)` : ''}`
                        : stage === 'finish'
                          ? '홈으로 가기'
                          : label}
                </span>
            </button>
        </>
    )
}
