import { useEffect, useRef } from 'react'
import { Toast } from '@/components/shared/Toast'

// 저장 실패 등 짧은 안내. message가 있으면 3초 동안 보이고 onClose로 비운다.
export function ActionToast({
    message,
    onClose,
    durationMs = 3000,
    placement = 'bottom'
}: {
    message: string | null
    onClose: () => void
    durationMs?: number
    /** 'top' 은 머리 영역 바로 아래(아래 입력창이 가리는 화면) */
    placement?: 'bottom' | 'top'
}) {
    const closeRef = useRef(onClose)
    closeRef.current = onClose
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(() => closeRef.current(), durationMs)
        return () => clearTimeout(timer)
    }, [message, durationMs])

    // 다른 토스트와 겹치지 않도록 공용 자리에 쌓는다(components/shared/Toast).
    return (
        <Toast
            open={Boolean(message)}
            placement={placement}>
            {message}
        </Toast>
    )
}
