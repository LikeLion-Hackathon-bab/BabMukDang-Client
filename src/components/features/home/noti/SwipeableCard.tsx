import { TrashIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { useEffect, useRef, useState, useCallback } from 'react'
import {
    fromEvent,
    merge,
    scan,
    switchMap,
    takeUntil,
    map,
    throttleTime,
    first
} from 'rxjs'

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'
const PEEK_DISTANCE = 48
const PEEK_DELAY = 500
const PEEK_HOLD = 500

interface SwipeableCardProps {
    children: React.ReactNode
    onDelete?: () => void
    threshold?: number
    duration?: number
    deleteButtonWidth?: number
    resistance?: number
    className?: string
    /** 삭제 버튼을 화면 읽기 프로그램이 읽을 이름. 없으면 보이는 글자 '삭제하기' */
    deleteLabel?: string
    /** 처음 보일 때 카드를 살짝 밀었다 되돌려 밀 수 있다는 것을 보인다(동작 줄이기 설정이면 안 함) */
    peek?: boolean
    /** 손으로 밀어서 삭제 버튼을 열었을 때 */
    onReveal?: () => void
}

export function SwipeableCard({
    children,
    onDelete,
    threshold = 60,
    duration = 300,
    deleteButtonWidth = 90,
    resistance = 0.4,
    className = '',
    deleteLabel,
    peek = false,
    onReveal
}: SwipeableCardProps) {
    const containerRef = useRef<HTMLDivElement>(null)
    const [translateX, setTranslateX] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const subscriptionRef = useRef<any>(null)
    // 부모가 그릴 때마다 새 함수가 와도 끌기 구독을 다시 만들지 않게 ref 로 둔다
    const revealRef = useRef(onReveal)
    useEffect(() => {
        revealRef.current = onReveal
    }, [onReveal])

    const SUPPORT_TOUCH = 'ontouchstart' in window
    const EVENTS = {
        start: SUPPORT_TOUCH ? 'touchstart' : 'mousedown',
        move: SUPPORT_TOUCH ? 'touchmove' : 'mousemove',
        end: SUPPORT_TOUCH ? 'touchend' : 'mouseup'
    }

    // 삭제 핸들러
    const handleDelete = useCallback(() => {
        if (onDelete) {
            onDelete()
        }
    }, [onDelete])

    // 애니메이션으로 원위치로 복귀
    const resetPosition = useCallback(() => {
        const startX = translateX
        const startTime = Date.now()

        const animate = () => {
            const elapsed = Date.now() - startTime
            const progress = Math.min(elapsed / duration, 1)
            const easeOut = 1 - Math.pow(1 - progress, 3) // ease-out cubic

            const newX = startX * (1 - easeOut)
            setTranslateX(newX)

            if (progress < 1) {
                requestAnimationFrame(animate)
            } else {
                setTranslateX(0)
                setIsDragging(false)
            }
        }

        requestAnimationFrame(animate)
    }, [translateX, duration])

    // 키보드로 삭제 버튼에 오면 카드를 밀어 버튼이 보이게 한다. 밀기 없이도 지울 수 있다(C-QA14).
    // 버튼을 떠나 카드 밖으로 가면 되돌린다
    const revealForFocus = useCallback(() => {
        setIsDragging(false)
        setTranslateX(-deleteButtonWidth)
    }, [deleteButtonWidth])
    const hideAfterBlur = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return
        setIsDragging(false)
        setTranslateX(0)
    }, [])

    // 스와이프 완료 시 삭제 버튼 표시 또는 원위치
    const handleSwipeComplete = useCallback(
        (distance: number) => {
            if (Math.abs(distance) >= threshold) {
                // 삭제 버튼이 완전히 보이도록 이동
                const targetX =
                    distance < 0 ? -deleteButtonWidth : deleteButtonWidth
                setTranslateX(targetX)
                setIsDragging(false)
                revealRef.current?.()
            } else {
                // 원위치로 복귀
                resetPosition()
                // setTranslateX(0)
                // setIsDragging(false)
            }
        },
        [threshold, deleteButtonWidth]
    )

    // 살짝 밀었다 되돌리기(C-QA14). 화면이 자리 잡은 뒤 한 번만
    useEffect(() => {
        if (!peek) return
        if (window.matchMedia?.(REDUCED_MOTION).matches) return
        const out = window.setTimeout(
            // 그새 손이나 키보드로 연 카드는 건드리지 않는다
            () => setTranslateX(x => (x === 0 ? -PEEK_DISTANCE : x)),
            PEEK_DELAY
        )
        const back = window.setTimeout(
            () => setTranslateX(x => (x === -PEEK_DISTANCE ? 0 : x)),
            PEEK_DELAY + duration + PEEK_HOLD
        )
        return () => {
            window.clearTimeout(out)
            window.clearTimeout(back)
            // 되돌리기 전에 멈추면(안내가 꺼지거나 첫 카드가 바뀜) 반쯤 밀린 채 남지 않게 한다
            setTranslateX(x => (x === -PEEK_DISTANCE ? 0 : x))
        }
    }, [peek, duration])

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        // 위치 추출 함수
        const toPos = (event: any) => {
            return SUPPORT_TOUCH
                ? event.changedTouches[0].clientX
                : event.clientX
        }

        // 이벤트 스트림 생성
        const start$ = fromEvent(container, EVENTS.start).pipe(
            map((e: any) => {
                return toPos(e)
            })
        )

        const move$ = fromEvent(container, EVENTS.move).pipe(
            map((e: any) => {
                return toPos(e)
            })
        )

        const end$ = fromEvent(container, EVENTS.end).pipe(
            map((e: any) => {
                return toPos(e)
            })
        )

        // 드래그 스트림
        const drag$ = start$.pipe(
            switchMap(start =>
                move$.pipe(
                    throttleTime(16), // 60fps
                    map(move => move - start),
                    takeUntil(end$)
                )
            ),
            map(distance => ({ distance, type: 'drag' }))
        )

        // 드롭 스트림
        const drop$ = start$.pipe(
            switchMap(start =>
                end$.pipe(
                    map(end => end - start),
                    map(distance => ({ distance, type: 'drop' })),
                    first()
                )
            )
        )

        // 스와이프 상태 관리
        const swipe$ = merge(drag$, drop$).pipe(
            scan(
                (state, event) => {
                    const { distance, type } = event
                    const newDistance = distance * resistance
                    if (type === 'drag') {
                        // 드래그 중 - 왼쪽으로만 스와이프 허용
                        let newX = Math.min(0, newDistance)
                        newX = Math.max(newX, -deleteButtonWidth)
                        setIsDragging(true)
                        setTranslateX(newX)
                        return { ...state, currentX: newX }
                    } else if (type === 'drop') {
                        // 드래그 종료
                        let newX = Math.min(0, newDistance)
                        newX = Math.max(newX, -deleteButtonWidth)
                        handleSwipeComplete(newX)
                        return { ...state, currentX: 0 }
                    }

                    return state
                },
                { currentX: 0 }
            )
        )

        // 구독 시작
        subscriptionRef.current = swipe$.subscribe()

        return () => {
            if (subscriptionRef.current) {
                subscriptionRef.current.unsubscribe()
            }
        }
    }, [handleSwipeComplete])

    return (
        <div
            className={`relative overflow-hidden ${className} select-none`}
            onBlur={hideAfterBlur}>
            {/* 메인 카드 */}
            <div
                ref={containerRef}
                className="relative z-20 cursor-grab bg-white active:cursor-grabbing"
                style={{
                    transform: `translateX(${translateX}px)`,
                    transition: isDragging
                        ? 'none'
                        : `transform ${duration}ms ease-out`
                }}>
                {children}
            </div>
            {/* 삭제 버튼: 카드 뒤에 두어 화면 읽기·Tab 순서가 알림 다음이 된다. 겹침은 z-index 로 */}
            <div
                className="bg-gray-4 absolute top-0 right-0 z-10 flex h-full w-20 items-center justify-center"
                style={{ width: `${deleteButtonWidth}px` }}>
                <button
                    type="button"
                    onClick={handleDelete}
                    onFocus={revealForFocus}
                    aria-label={deleteLabel}
                    className="text-caption-medium flex h-full w-full flex-col items-center justify-center gap-10 text-white">
                    <TrashIcon strokecolor={COLORS.white} />
                    삭제하기
                </button>
            </div>
        </div>
    )
}
