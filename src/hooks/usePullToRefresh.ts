import {
    RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef,
    useState
} from 'react'

import {
    PULL_HOLD,
    PULL_TRIGGER,
    dampPull,
    shouldStartPull
} from '@/lib/pullRefresh'

export type PullPhase = 'idle' | 'pulling' | 'refreshing'

// 새로고침이 너무 빨리 끝나도 안내(추천 메뉴)를 읽을 시간은 준다.
const MIN_REFRESH_MS = 700

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * 스크롤 영역(<main>)을 맨 위에서 아래로 당기면 onRefresh 를 부른다(C-PTR1).
 *
 * - 브라우저 기본 새로고침(안드로이드 크롬은 body overscroll-behavior 로 이미 꺼 둠, iOS 사파리 탭은
 *   끌 방법이 없음)과 겹치지 않게, 당기기로 정한 순간부터 touchmove 기본 동작을 막는다.
 *   iOS 는 첫 touchmove 를 막지 않으면 그 뒤로 막을 수 없어서 첫 움직임에서 바로 정한다.
 * - 홈 화면 PWA(iOS 독립 실행)에는 기본 새로고침이 없으므로 이 기능이 유일한 새로고침이다.
 * - 화면 위치는 transform 으로만 옮긴다(레이아웃 다시 계산 없음). 값은 프레임마다 한 번만 반영한다.
 */
export function usePullToRefresh(
    anchorRef: RefObject<HTMLElement | null>,
    onRefresh: () => Promise<unknown>,
    options: { onPullStart?: () => void } = {}
) {
    const [pull, setPull] = useState(0)
    const [phase, setPhase] = useState<PullPhase>('idle')
    const phaseRef = useRef<PullPhase>('idle')
    const onRefreshRef = useRef(onRefresh)
    const onPullStartRef = useRef(options.onPullStart)
    useLayoutEffect(() => {
        onRefreshRef.current = onRefresh
        onPullStartRef.current = options.onPullStart
    })

    const setPhaseBoth = (p: PullPhase) => {
        phaseRef.current = p
        setPhase(p)
    }

    const refresh = useCallback(async () => {
        if (phaseRef.current === 'refreshing') return
        setPhaseBoth('refreshing')
        setPull(PULL_HOLD)
        try {
            await Promise.all([
                Promise.resolve()
                    .then(() => onRefreshRef.current())
                    .catch(() => {}),
                wait(MIN_REFRESH_MS)
            ])
        } finally {
            setPhaseBoth('idle')
            setPull(0)
        }
    }, [])

    useEffect(() => {
        const main = anchorRef.current?.closest('main')
        if (!main) return
        let tracking = false
        let active = false
        let startX = 0
        let startY = 0
        let current = 0
        let frame = 0

        const show = (value: number) => {
            current = value
            if (frame) return
            frame = requestAnimationFrame(() => {
                frame = 0
                setPull(current)
            })
        }
        const reset = () => {
            tracking = false
            active = false
        }

        const onStart = (e: TouchEvent) => {
            // 당기는 중에 손가락이 하나 더 닿으면 당기기를 취소하고 제자리로 돌린다
            if (e.touches.length > 1 && (active || tracking)) {
                cancel()
                return
            }
            // 지난 터치의 끝을 못 받았어도(대상이 화면에서 빠짐 등) 새 터치는 처음부터 센다
            reset()
            if (phaseRef.current === 'refreshing') return
            if (e.touches.length !== 1 || main.scrollTop > 0) return
            tracking = true
            startX = e.touches[0].clientX
            startY = e.touches[0].clientY
        }
        const onMove = (e: TouchEvent) => {
            if (!tracking) return
            if (e.touches.length !== 1) {
                cancel()
                return
            }
            const dx = e.touches[0].clientX - startX
            const dy = e.touches[0].clientY - startY
            if (!active) {
                if (dx === 0 && dy === 0) return
                if (!shouldStartPull(main.scrollTop, dx, dy)) {
                    tracking = false
                    return
                }
                active = true
                setPhaseBoth('pulling')
                onPullStartRef.current?.()
            }
            if (e.cancelable) e.preventDefault()
            show(dampPull(dy))
        }
        const onEnd = () => {
            if (!active) {
                reset()
                return
            }
            const reached = current >= PULL_TRIGGER
            reset()
            if (frame) cancelAnimationFrame(frame)
            frame = 0
            if (reached) {
                void refresh()
            } else {
                setPhaseBoth('idle')
                setPull(0)
            }
            current = 0
        }
        const cancel = () => {
            if (active) {
                if (frame) cancelAnimationFrame(frame)
                frame = 0
                current = 0
                setPhaseBoth('idle')
                setPull(0)
            }
            reset()
        }

        main.addEventListener('touchstart', onStart, { passive: true })
        main.addEventListener('touchmove', onMove, { passive: false })
        main.addEventListener('touchend', onEnd, { passive: true })
        main.addEventListener('touchcancel', cancel, { passive: true })
        return () => {
            main.removeEventListener('touchstart', onStart)
            main.removeEventListener('touchmove', onMove)
            main.removeEventListener('touchend', onEnd)
            main.removeEventListener('touchcancel', cancel)
            if (frame) cancelAnimationFrame(frame)
        }
    }, [anchorRef, refresh])

    const isRefreshing = useCallback(
        () => phaseRef.current === 'refreshing',
        []
    )
    return { pull, phase, refresh, isRefreshing }
}
