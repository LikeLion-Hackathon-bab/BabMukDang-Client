import { RefObject, useLayoutEffect, useRef } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'

// 화면(주소)이 바뀔 때 새 화면을 짧게 흐렸다가 보여 준다.
// - 투명도만 바꾼다. transform 을 쓰면 안쪽 고정(fixed) 버튼이 움직이는 동안 자리를 잃는다.
// - 첫 화면에는 하지 않는다(스플래시 뒤 바로 보이게).
// - 그린 직후가 아니라 그리기 전(useLayoutEffect)에 시작해야 새 화면이 한 번 번쩍이지 않는다.
export function useRouteEnter(
    ref: RefObject<HTMLElement | null>,
    routeKey: string
) {
    const first = useRef(true)
    useLayoutEffect(() => {
        if (first.current) {
            first.current = false
            return
        }
        const el = ref.current
        if (!el || typeof el.animate !== 'function') return
        if (window.matchMedia?.(REDUCED).matches) return
        const animation = el.animate([{ opacity: 0 }, { opacity: 1 }], {
            duration: 180,
            easing: 'cubic-bezier(0.2, 0, 0, 1)'
        })
        return () => animation.cancel()
    }, [ref, routeKey])
}
