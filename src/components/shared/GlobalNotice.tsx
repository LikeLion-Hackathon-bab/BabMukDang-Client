import { useEffect } from 'react'

import { Toast } from './Toast'
import { useNoticeStore } from '@/store/noticeStore'

// 화면을 옮겨도 남는 안내 토스트. Layout 이 한 번만 그린다.
export function GlobalNotice({ durationMs = 3000 }: { durationMs?: number }) {
    const message = useNoticeStore(state => state.message)
    const seq = useNoticeStore(state => state.seq)
    const clear = useNoticeStore(state => state.clear)
    useEffect(() => {
        if (!message) return
        const timer = setTimeout(clear, durationMs)
        return () => clearTimeout(timer)
    }, [message, seq, durationMs, clear])
    return <Toast open={Boolean(message)}>{message}</Toast>
}
