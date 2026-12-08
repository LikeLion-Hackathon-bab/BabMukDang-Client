import {
    RefObject,
    useCallback,
    useEffect,
    useLayoutEffect,
    useRef
} from 'react'

import {
    PULL_HOLD,
    PULL_TRIGGER,
    dampPull,
    shouldStartPull,
    undampPull
} from '@/lib/pullRefresh'

export type PullPhase = 'idle' | 'pulling' | 'armed' | 'refreshing'

// 새로고침이 너무 빨리 끝나도 안내(추천 메뉴)를 읽을 시간은 준다.
const MIN_REFRESH_MS = 700
// 놓은 뒤 제자리·붙잡는 자리로 갈 때. 빠르게 출발해 천천히 멈추는 감속(스프링 느낌, easeOutQuint)
const SETTLE_MS = 450
const REDUCED = '(prefers-reduced-motion: reduce)'

const wait = (ms: number) => new Promise(r => setTimeout(r, ms))

/**
 * 스크롤 영역(<main>)을 맨 위에서 아래로 당기면 onRefresh 를 부른다(C-PTR1, 부드럽게 C-PTR2).
 *
 * - 브라우저 기본 새로고침(안드로이드 크롬은 body overscroll-behavior 로 이미 꺼 둠, iOS 사파리 탭은
 *   끌 방법이 없음)과 겹치지 않게, 당기기로 정한 순간부터 touchmove 기본 동작을 막는다.
 *   iOS 는 첫 touchmove 를 막지 않으면 그 뒤로 막을 수 없어서 첫 움직임에서 바로 정한다.
 * - 당기는 동안에는 React 를 다시 그리지 않는다. 손가락을 따라가는 값(이동·안내 투명도·사진 회전)은
 *   요소 style 에 프레임마다 한 번 직접 쓴다.
 *   예전에는 프레임마다 setState 로 홈 글 목록 전체를 다시 그려서 휴대폰에서 끊겼다.
 * - transform 은 움직이는 동안에만 붙인다. 평소에 붙어 있으면 긴 목록이 통째로 GPU 층이 되고
 *   안쪽 fixed 요소의 기준이 바뀐다. 놓은 뒤 감속 전환은 data-ptr='settle' 일 때만(main.css).
 * - React 쪽에는 단계가 바뀔 때만(onPhase) 알린다.
 */
export function usePullToRefresh(
    contentRef: RefObject<HTMLElement | null>,
    onRefresh: () => Promise<unknown>,
    options: {
        onPhase?: (phase: PullPhase) => void
    } = {}
) {
    const phaseRef = useRef<PullPhase>('idle')
    const onRefreshRef = useRef(onRefresh)
    const optionsRef = useRef(options)
    useLayoutEffect(() => {
        onRefreshRef.current = onRefresh
        optionsRef.current = options
    })
    // 위치 쓰기는 effect 안에서 만든 함수를 refresh 도 쓰도록 ref 로 건넨다
    const moveRef = useRef<(y: number) => void>(() => {})

    // 홈을 떠난 뒤 끝난 새로고침이 다음 홈 화면의 안내 상태를 건드리지 않게 한다
    const mountedRef = useRef(true)
    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
        }
    }, [])
    const setPhase = useCallback((p: PullPhase) => {
        if (!mountedRef.current || phaseRef.current === p) return
        phaseRef.current = p
        optionsRef.current.onPhase?.(p)
    }, [])

    const refresh = useCallback(async () => {
        if (phaseRef.current === 'refreshing') return
        setPhase('refreshing')
        moveRef.current(PULL_HOLD)
        try {
            await Promise.all([
                Promise.resolve()
                    .then(() => onRefreshRef.current())
                    .catch(() => {}),
                wait(MIN_REFRESH_MS)
            ])
        } finally {
            setPhase('idle')
            moveRef.current(0)
        }
    }, [setPhase])

    useEffect(() => {
        const content = contentRef.current
        const main = content?.closest('main')
        if (!content || !main) return
        // 동작 줄이기는 한 번 읽고 설정이 바뀔 때만 다시 읽는다(프레임마다 부르지 않게)
        const mq = window.matchMedia?.(REDUCED)
        let reducedNow = !!mq?.matches
        const onReducedChange = () => {
            reducedNow = !!mq?.matches
        }
        mq?.addEventListener?.('change', onReducedChange)
        const reduced = () => reducedNow

        let tracking = false
        let active = false
        let startX = 0
        let startY = 0
        let current = 0
        let frame = 0
        let settleTimer = 0

        // 값은 움직이는 요소에만 직접 쓴다. 글 묶음에 CSS 변수를 쓰면 상속 때문에 글 목록 전체의
        // 스타일을 매 프레임 다시 계산해서(측정 p95 33ms) 변수 대신 각 요소의 style 에 쓴다.
        const write = (y: number) => {
            const p = Math.max(0, Math.min(1, (y - 8) / (PULL_TRIGGER - 8)))
            content.style.transform =
                y > 0 ? `translate3d(0, ${y.toFixed(1)}px, 0)` : ''
            const ind = content.querySelector<HTMLElement>('.ptr-indicator')
            const photo = content.querySelector<HTMLElement>('.ptr-photo')
            if (ind) ind.style.opacity = p.toFixed(3)
            if (photo) {
                photo.style.rotate = `${reduced() ? 0 : Math.round(y * 2.4)}deg`
                photo.style.scale = (0.6 + 0.4 * p).toFixed(3)
            }
        }
        // 놓은 뒤 y 로 감속하며 옮긴다(main.css 의 [data-ptr='settle'] 전환)
        const settle = (y: number) => {
            window.clearTimeout(settleTimer)
            if (frame) cancelAnimationFrame(frame)
            frame = 0
            current = y
            content.dataset.ptr = 'settle'
            write(y)
            // 제자리로 돌아간 뒤에는 transform 을 떼어 평소 상태로 둔다
            if (y === 0)
                settleTimer = window.setTimeout(() => {
                    if (current === 0) delete content.dataset.ptr
                }, SETTLE_MS + 50)
        }
        moveRef.current = settle
        // 당기는 동안은 손가락을 바로 따라간다. 값은 프레임마다 한 번만 쓴다
        const follow = (y: number) => {
            current = y
            if (frame) return
            frame = requestAnimationFrame(() => {
                frame = 0
                write(current)
            })
        }
        // 전환 중인 지금 위치(computed transform 의 세로 이동)
        const visibleY = () => {
            const m = getComputedStyle(content).transform
            if (!m || m === 'none') return 0
            const v = m.match(/matrix(3d)?\(([^)]+)\)/)
            if (!v) return 0
            const n = v[2].split(',').map(Number)
            const ty = v[1] ? n[13] : n[5]
            return Number.isFinite(ty) && ty > 0 ? ty : 0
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
                window.clearTimeout(settleTimer)
                // 돌아가던 중에 다시 잡으면 지금 보이는 자리에서 이어 당긴다(튀지 않게)
                if (content.dataset.ptr === 'settle') {
                    const seen = visibleY()
                    startY -= undampPull(seen)
                    current = seen
                }
                content.dataset.ptr = 'drag'
                setPhase('pulling')
            }
            if (e.cancelable) e.preventDefault()
            const y = dampPull(e.touches[0].clientY - startY)
            setPhase(y >= PULL_TRIGGER ? 'armed' : 'pulling')
            follow(y)
        }
        const onEnd = () => {
            if (!active) {
                reset()
                return
            }
            const reached = current >= PULL_TRIGGER
            reset()
            if (reached) {
                void refresh()
            } else {
                setPhase('idle')
                settle(0)
            }
        }
        const cancel = () => {
            if (active) {
                setPhase('idle')
                settle(0)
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
            window.clearTimeout(settleTimer)
            mq?.removeEventListener?.('change', onReducedChange)
            moveRef.current = () => {}
        }
    }, [contentRef, refresh, setPhase])

    const isRefreshing = useCallback(
        () => phaseRef.current === 'refreshing',
        []
    )
    return { refresh, isRefreshing }
}
