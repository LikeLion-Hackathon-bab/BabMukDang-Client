import { useEffect, useState } from 'react'
import { useSocket } from '@/contexts/SocketContext'
import { COLORS } from '@/constants/colors'
import { useLocation, useNavigate } from 'react-router-dom'
import {
    DEFAULT_READY_BUTTON_LABEL,
    readyButtonLabelMap
} from '@/constants/onboardingRoute'
import { allRecentMenusEmpty } from '@/lib/roomStep'
import { useExcludeChoiceStore } from '@/store/excludeChoiceStore'

/** 모두 준비한 뒤 다음 단계로 넘어가기까지 기다리는 초. Socket READY_COUNTDOWN_MS(2000)와 같아야 한다 */
const READY_COUNTDOWN_SEC = 2

export function OnboardingButton() {
    const {
        socket,
        connected,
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
    // 하나도 안 골랐으면 버튼이 결과를 말한다: 아무것도 빼지 않고 넘어간다(DS-25, DW4-20)
    const excludeMine = useExcludeChoiceStore(s => s.mineCount)
    const label =
        routeStage === 'exclude-menu' && allRecentMenusEmpty(initialState)
            ? '다음으로'
            : routeStage === 'exclude-menu' && excludeMine === 0
              ? '빼지 않고 넘어가기'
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
        // 누르는 순간에는 소켓 객체의 실제 상태를 본다(그리는 값보다 최신)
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
            {/* 대기실은 버튼 위에 준비한 인원을 늘 보인다(시안 '현재 대기중인 친구 1/3', 지금은 '준비한 친구 1/3명') */}
            {routeStage === 'waiting' && participantCount > 0 && (
                <p
                    aria-live="polite"
                    aria-atomic="true"
                    className="text-body2-semibold text-primary-700 absolute -top-30 left-0 w-full text-center">
                    {/* 버튼 이름 '준비 완료'와 같은 말로 센다(DS-5) */}
                    준비한 친구 {readyCount}/{participantCount}명
                </p>
            )}
            {/* 그리기는 Provider 의 connected 로 한다. 소켓 객체의 connected 는 바뀌어도 다시 그리지 않아
                Provider 값(memo)과 어긋날 수 있었다(C-BV3) */}
            <button
                disabled={!connected}
                onClick={onClickReady}
                // 누를 수 있는 동안은 주색 계열 바탕과 테두리로 둔다. 예전에는 늘 회색이라 꺼진 버튼처럼 보였다.
                // 회색은 소켓이 끊겨 정말 못 누를 때만 쓴다(DS-5)
                className={`relative h-full w-full overflow-hidden rounded-full border p-0 ${
                    connected
                        ? 'border-primary-300 text-gray-8'
                        : 'text-gray-5 border-transparent'
                }`}
                style={{
                    backgroundColor: connected
                        ? COLORS.primary100
                        : COLORS.gray2
                }}>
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
