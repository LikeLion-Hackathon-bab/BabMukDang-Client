import { useEffect, useRef, useState } from 'react'
import { useSocket } from '../../../contexts/SocketContext'
import { useLocation } from 'react-router-dom'
import { stageResultMessage } from './roomText'

// 단계 순서(공고는 date·time 없이 location부터). 앞으로 넘어갈 때만 방금 끝난 단계의 결과를 알린다(34번, F57)
const STAGE_ORDER: Record<string, number> = {
    waiting: 0,
    date: 1,
    time: 2,
    location: 3,
    'location-vote': 4,
    'exclude-menu': 5,
    menu: 6,
    restaurant: 7,
    finish: 8
}

// 알릴 결과가 없을 때 새 단계 첫 안내
const STAGE_ENTRY_HINT: Record<string, string> = {
    'location-vote': '만날 장소를 정해보아요!',
    restaurant: '만남 장소 근처 맛집 중 골라보아요.'
}

export function ToastMessage() {
    const { finalStateMessage, notice } = useSocket()
    const [isOpen, setIsOpen] = useState(false)
    const [message, setMessage] = useState('')
    const { pathname } = useLocation()
    const currentStage = pathname.split('/')[2] ?? ''
    const prevStageRef = useRef<string | null>(null)
    // 결과를 기다리는 끝난 단계(결과가 단계 전환보다 늦게 와도 알린다, N2)
    const [pendingStage, setPendingStage] = useState<string | null>(null)

    const show = (text: string) => {
        setMessage(text)
        setIsOpen(true)
    }

    // 단계가 바뀔 때: 앞으로 넘어갔으면 방금 끝난 단계의 결과, 없으면 새 단계 안내.
    // 동점 재투표(같은 단계)·공통 시간 없음(이전 단계로)·새로고침 첫 진입에서는 결과를 알리지 않는다(16번 R-2, 34번)
    useEffect(() => {
        const prev = prevStageRef.current
        prevStageRef.current = currentStage
        if (prev === null || prev === currentStage) return
        const forward =
            (STAGE_ORDER[currentStage] ?? -1) > (STAGE_ORDER[prev] ?? -1)
        if (!forward) {
            setPendingStage(null)
            setIsOpen(false)
            return
        }
        const result = stageResultMessage(prev, finalStateMessage)
        if (result) {
            setPendingStage(null)
            show(result)
            return
        }
        setPendingStage(result === undefined ? prev : null)
        const hint = STAGE_ENTRY_HINT[currentStage]
        if (hint) show(hint)
        else setIsOpen(false)
        // finalStateMessage 는 아래 효과에서 따로 본다
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentStage])

    // 끝난 단계의 결과가 늦게 오면 그때 알린다
    useEffect(() => {
        if (!pendingStage) return
        const result = stageResultMessage(pendingStage, finalStateMessage)
        if (result) {
            setPendingStage(null)
            show(result)
        }
    }, [pendingStage, finalStateMessage])

    // 동점·재선택·저장 실패 안내가 뜨면 결과 토스트는 닫는다. 같은 자리에 겹치지 않는다(16번 R-2)
    useEffect(() => {
        if (notice) setIsOpen(false)
    }, [notice])
    useEffect(() => {
        if (!isOpen) return

        const durationMs = 3000
        const timer = setTimeout(() => {
            setIsOpen(false)
        }, durationMs)

        return () => clearTimeout(timer)
    }, [isOpen, message])

    return (
        <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-114 left-1/2 z-50 w-full -translate-x-1/2 transform px-20 transition-opacity duration-300 ${
                isOpen && !notice
                    ? 'opacity-100'
                    : 'pointer-events-none opacity-0'
            }`}>
            <div className="text-14 rounded-12 flex items-center justify-center bg-black/80 px-16 py-21 text-center break-words text-white shadow-lg empty:hidden">
                {message}
            </div>
        </div>
    )
}
