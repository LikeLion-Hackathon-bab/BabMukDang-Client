import { RefObject, useEffect, useRef } from 'react'

const REDUCED = '(prefers-reduced-motion: reduce)'
// 이만큼 끌어내리거나 빠르게 튕기면 닫는다. 덜 끌면 제자리로 돌아간다.
const CLOSE_DISTANCE = 96
const CLOSE_VELOCITY = 0.5 // px/ms
const START_SLOP = 6

// 아래에서 올라온 시트를 손가락으로 끌어내려 닫는다.
// - 손잡이(handleRef) 안에서 시작하면 언제나 끌 수 있다.
// - 내용(scrollRef)에서 시작하면 맨 위까지 올라가 있을 때 아래로 끌 때만 시트가 움직인다.
//   그 밖에는 원래대로 내용이 스크롤된다.
export function useSheetDragClose({
    sheetRef,
    handleRef,
    scrollRef,
    onClose
}: {
    sheetRef: RefObject<HTMLElement | null>
    handleRef: RefObject<HTMLElement | null>
    scrollRef: RefObject<HTMLElement | null>
    onClose?: () => void
}) {
    const onCloseRef = useRef(onClose)
    onCloseRef.current = onClose

    useEffect(() => {
        const sheet = sheetRef.current
        if (!sheet) return
        let startY = 0
        let startAt = 0
        let lastY = 0
        let lastAt = 0
        let velocity = 0
        let allowed = false
        let dragging = false
        let timer: ReturnType<typeof setTimeout> | undefined

        const reduced = () =>
            typeof window.matchMedia === 'function' &&
            window.matchMedia(REDUCED).matches
        const setY = (y: number, animate: boolean) => {
            sheet.style.transition =
                animate && !reduced() ? 'transform 200ms ease-out' : 'none'
            sheet.style.transform = y ? `translateY(${y}px)` : ''
        }

        const onStart = (e: TouchEvent) => {
            if (e.touches.length !== 1) {
                allowed = false
                return
            }
            const target = e.target as Node
            const fromHandle = !!handleRef.current?.contains(target)
            const scroller = scrollRef.current
            allowed =
                fromHandle ||
                (!!scroller &&
                    scroller.contains(target) &&
                    scroller.scrollTop <= 0)
            dragging = false
            startY = lastY = e.touches[0].clientY
            startAt = lastAt = e.timeStamp
            velocity = 0
        }
        const onMove = (e: TouchEvent) => {
            if (!allowed) return
            if (e.touches.length !== 1) {
                // 두 손가락이면 끄는 것을 멈추고 제자리로
                allowed = false
                if (dragging) setY(0, true)
                dragging = false
                return
            }
            const y = e.touches[0].clientY
            const dy = y - startY
            if (!dragging) {
                if (dy < -START_SLOP) {
                    // 위로 밀면 내용 스크롤에 맡긴다
                    allowed = false
                    return
                }
                if (dy < START_SLOP) return
                dragging = true
            }
            e.preventDefault()
            const dt = e.timeStamp - lastAt
            if (dt > 0) velocity = (y - lastY) / dt
            lastY = y
            lastAt = e.timeStamp
            setY(Math.max(0, dy), false)
        }
        const onEnd = () => {
            if (!dragging) return
            dragging = false
            allowed = false
            const dy = Math.max(0, lastY - startY)
            const quickFlick =
                velocity > CLOSE_VELOCITY && lastAt - startAt < 400 && dy > 24
            if (dy > CLOSE_DISTANCE || quickFlick) {
                setY(sheet.offsetHeight, true)
                clearTimeout(timer)
                timer = setTimeout(
                    () => {
                        onCloseRef.current?.()
                        // 다음에 열 때는 제자리에서 시작한다
                        timer = setTimeout(() => setY(0, false), 350)
                    },
                    reduced() ? 0 : 200
                )
            } else {
                setY(0, true)
            }
        }

        const onCancel = () => {
            if (dragging) setY(0, true)
            dragging = false
            allowed = false
        }

        sheet.addEventListener('touchstart', onStart, { passive: true })
        // 끄는 동안 바깥 화면이 같이 움직이지 않게 preventDefault 하려면 passive:false
        sheet.addEventListener('touchmove', onMove, { passive: false })
        sheet.addEventListener('touchend', onEnd)
        sheet.addEventListener('touchcancel', onCancel)
        return () => {
            clearTimeout(timer)
            sheet.removeEventListener('touchstart', onStart)
            sheet.removeEventListener('touchmove', onMove)
            sheet.removeEventListener('touchend', onEnd)
            sheet.removeEventListener('touchcancel', onCancel)
            sheet.style.transform = ''
            sheet.style.transition = ''
        }
    }, [sheetRef, handleRef, scrollRef])
}
