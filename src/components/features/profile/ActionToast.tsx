import { useEffect, useRef } from 'react'

// 저장 실패 등 짧은 안내. message가 있으면 3초 동안 보이고 onClose로 비운다.
export function ActionToast({
    message,
    onClose,
    durationMs = 3000
}: {
    message: string | null
    onClose: () => void
    durationMs?: number
}) {
    const closeRef = useRef(onClose)
    closeRef.current = onClose
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(() => closeRef.current(), durationMs)
        return () => clearTimeout(timer)
    }, [message, durationMs])

    return (
        <div
            role="status"
            aria-live="polite"
            className={`fixed bottom-114 left-1/2 z-50 w-full -translate-x-1/2 transform px-20 transition-opacity duration-300 ${
                message ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}>
            {message && (
                <div className="text-14 rounded-12 flex items-center justify-center bg-black/80 px-16 py-21 text-center text-white shadow-lg">
                    {message}
                </div>
            )}
        </div>
    )
}
