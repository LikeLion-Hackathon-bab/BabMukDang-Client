import { useEffect, useRef, useState } from 'react'

import { Toast } from './Toast'
import { useNoticeStore } from '@/store/noticeStore'

// 화면을 옮겨도 남는 안내 토스트. Layout 이 한 번만 그린다.
// 되돌리기 같은 버튼이 있으면 누를 시간을 조금 더 주고, 그 위에 마우스나 포커스가 있는 동안은 닫지 않는다.
// 누른 메뉴가 사라져 포커스를 잃었으면(숨긴 글 카드) 키보드로 바로 누를 수 있게 버튼으로 포커스를 옮긴다.
export function GlobalNotice({ durationMs = 3000 }: { durationMs?: number }) {
    const message = useNoticeStore(state => state.message)
    const action = useNoticeStore(state => state.action)
    const seq = useNoticeStore(state => state.seq)
    const clear = useNoticeStore(state => state.clear)
    const [held, setHeld] = useState(false)
    const buttonRef = useRef<HTMLButtonElement | null>(null)
    useEffect(() => {
        if (!message || held) return
        const timer = setTimeout(clear, action ? 5000 : durationMs)
        return () => clearTimeout(timer)
    }, [message, action, seq, durationMs, clear, held])
    useEffect(() => {
        if (!action) return
        const active = document.activeElement
        if (!active || active === document.body) buttonRef.current?.focus()
    }, [action, seq])
    useEffect(() => {
        if (!message) setHeld(false)
    }, [message])
    return (
        <Toast open={Boolean(message)}>
            {message && action ? (
                <span
                    className="flex w-full flex-row items-center justify-between gap-12 text-left"
                    onMouseEnter={() => setHeld(true)}
                    onMouseLeave={() => setHeld(false)}
                    onFocus={() => setHeld(true)}
                    onBlur={() => setHeld(false)}>
                    <span>{message}</span>
                    <button
                        ref={buttonRef}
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
