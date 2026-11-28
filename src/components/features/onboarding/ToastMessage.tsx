import { useEffect, useState } from 'react'
import { useSocket } from '../../../contexts/SocketContext'
import { useLocation } from 'react-router-dom'
import { josaRo } from './roomText'

type ToastMessageProps = {
    isOpen: boolean
    message: string
    onClose?: () => void
    durationMs?: number
}

export function ToastMessage() {
    const { finalStateMessage, finalState, notice } = useSocket()
    const [isOpen, setIsOpen] = useState(false)
    const [message, setMessage] = useState('')
    const pathname = useLocation()

    useEffect(() => {
        const currentStage = pathname.pathname.split('/')[2]
        switch (currentStage) {
            case 'location':
                if (finalStateMessage.date) {
                    // 시안 F57 '8월 17일로 날짜가 정해졌어요!'
                    setMessage(
                        `${finalStateMessage.date}${josaRo(finalStateMessage.date)} 날짜가 정해졌어요!`
                    )
                } else {
                    setMessage('')
                }
                break
            case 'location-vote':
                if (finalStateMessage.location) {
                    setMessage(`${finalStateMessage.location}에서 만나요!`)
                } else {
                    setMessage('만날 장소를 정해보아요!')
                }
                break
            case 'exclude-menu':
                if (
                    finalStateMessage['exclude-menu'] &&
                    finalStateMessage['exclude-menu'].length > 0
                ) {
                    setMessage(
                        `${finalStateMessage['exclude-menu']?.join(', ')} 제외`
                    )
                } else {
                    setMessage('메뉴 제외 없이 진행해요!')
                }
                break
            case 'menu':
                if (finalStateMessage.menu) {
                    // 시안 F57 '‘햄버거’로 메뉴가 정해졌어요!'
                    setMessage(
                        `‘${finalStateMessage.menu}’${josaRo(finalStateMessage.menu)} 메뉴가 정해졌어요!`
                    )
                } else {
                    setMessage('메뉴를 고르지 않았어요!')
                }
                break
            case 'restaurant':
                if (finalStateMessage.restaurant) {
                    setMessage(
                        `${finalStateMessage.restaurant} 식당에서 만나요!`
                    )
                } else {
                    setMessage('만남 장소 근처 맛집 중 골라보아요.')
                }
                break
            default:
                setMessage('')
                break
        }
        setIsOpen(true)
    }, [finalState, pathname])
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
    }, [isOpen])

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
