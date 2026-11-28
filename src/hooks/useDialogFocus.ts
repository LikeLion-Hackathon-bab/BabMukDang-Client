import { RefObject, useEffect, useRef } from 'react'

const FOCUSABLE =
    'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'

const focusablesIn = (root: HTMLElement) =>
    [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        el => el.getClientRects().length > 0
    )

// 대화상자(모달) 초점 관리: 열리면 안의 첫 조작 요소로 초점을 옮기고, Tab은 안에서만 돌고,
// 닫히면 열기 전에 초점이 있던 요소(여는 버튼)로 돌려준다. onEscape가 있으면 Esc로 닫는다.
export function useDialogFocus(
    ref: RefObject<HTMLElement | null>,
    active: boolean,
    onEscape?: () => void
) {
    const escapeRef = useRef(onEscape)
    escapeRef.current = onEscape

    useEffect(() => {
        const root = ref.current
        if (!active || !root) return
        const opener =
            document.activeElement instanceof HTMLElement &&
            document.activeElement !== document.body
                ? document.activeElement
                : null
        if (!root.contains(document.activeElement)) {
            const first = focusablesIn(root)[0]
            ;(first ?? root).focus({ preventScroll: true })
        }
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && escapeRef.current) {
                e.preventDefault()
                e.stopPropagation()
                escapeRef.current()
                return
            }
            if (e.key !== 'Tab') return
            const items = focusablesIn(root)
            if (items.length === 0) {
                e.preventDefault()
                return
            }
            const first = items[0]
            const last = items[items.length - 1]
            const current = document.activeElement
            if (e.shiftKey && (current === first || !root.contains(current))) {
                e.preventDefault()
                last.focus()
            } else if (
                !e.shiftKey &&
                (current === last || !root.contains(current))
            ) {
                e.preventDefault()
                first.focus()
            }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
            document.removeEventListener('keydown', onKeyDown, true)
            const current = document.activeElement
            const lost =
                !current || current === document.body || root.contains(current)
            if (lost && opener && opener.isConnected)
                opener.focus({ preventScroll: true })
        }
    }, [active, ref])
}
