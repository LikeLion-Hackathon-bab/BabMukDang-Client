import { useEffect } from 'react'

import { Toast } from './Toast'
import { useNoticeStore } from '@/store/noticeStore'

// 화면을 옮겨도 남는 안내 토스트. Layout 이 한 번만 그린다.
// 되돌리기 같은 버튼이 있으면 누를 시간을 조금 더 준다.
export function GlobalNotice({ durationMs = 3000 }: { durationMs?: number }) {
    const message = useNoticeStore(state => state.message)
    const action = useNoticeStore(state => state.action)
    const seq = useNoticeStore(state => state.seq)
    const clear = useNoticeStore(state => state.clear)
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(clear, action ? 5000 : durationMs)
        return () => clearTimeout(timer)
    }, [message, action, seq, durationMs, clear])
    return (
        <Toast open={Boolean(message)}>
            {message && action ? (
                <span className="flex w-full flex-row items-center justify-between gap-12 text-left">
                    <span>{message}</span>
                    <button
                        type="button"
                        onClick={() => {
                            clear()
                            action.run()
                        }}
                        className="text-body2-semibold pointer-events-auto flex min-h-44 flex-none items-center text-white underline">
                        {action.label}
                    </button>
                </span>
            ) : (
                message
            )}
        </Toast>
    )
}
