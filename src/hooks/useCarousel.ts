import {
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    useCallback
} from 'react'
import {
    fromEvent,
    merge,
    scan,
    switchMap,
    takeUntil,
    map,
    share,
    first,
    throttleTime,
    interval,
    takeWhile,
    of,
    concat,
    defer,
    animationFrameScheduler,
    filter,
    tap
} from 'rxjs'

interface UseCarouselOptions {
    itemCount: number
    threshold?: number
    duration?: number
    autoPlay?: boolean
    autoPlayInterval?: number
    gap?: number
    initialPosition?: number
    clickThreshold?: number // 클릭으로 인정할 최대 이동 거리
}

interface UseCarouselReturn {
    currentIndex: number
    translateX: number
    goToNext: () => void
    goToPrev: () => void
    goToIndex: (index: number) => void
    isDragging: boolean
    containerRef: React.RefObject<HTMLDivElement | null>
    cardRef: React.RefObject<HTMLDivElement | null>
    handleCardClick: (
        index: number,
        event: React.MouseEvent | React.TouchEvent
    ) => void
}

export function useCarousel({
    itemCount,
    threshold = 30,
    duration = 300,
    autoPlay = false,
    autoPlayInterval = 3000,
    gap = 16,
    initialPosition = 0,
    clickThreshold = 10 // 10px 이내 움직임은 클릭으로 처리
}: UseCarouselOptions): UseCarouselReturn {
    const containerRef = useRef<HTMLDivElement>(null)
    const cardRef = useRef<HTMLDivElement>(null)
    // 폭은 그릴 때가 아니라 쓸 때마다 DOM에서 잰다. 예전에는 렌더 중에 ref를 읽어서, 공고가 늦게 도착하면
    // 카드 폭 0으로 계산한 위치(카드 왼쪽 끝이 화면 가운데)가 그대로 남았다(공고 1개가 오른쪽으로 밀림).
    const measure = () => ({
        container: containerRef.current?.offsetWidth || 0,
        card: cardRef.current?.offsetWidth || 0
    })
    // index번째 카드를 가운데에 두는 translateX
    const positionFor = (index: number) => {
        const { container, card } = measure()
        return (container - card) / 2 - index * (card + gap)
    }
    const [translateX, setTranslateX] = useState(initialPosition)
    const [currentIndex, setCurrentIndex] = useState(0)
    const [isDragging, setIsDragging] = useState(false)
    const autoPlayRef = useRef<number>(0)
    const subscriptionRef = useRef<any>(null)

    // 드래그/클릭 상태 추적
    const dragStateRef = useRef({
        startX: 0,
        totalDistance: 0,
        isDragIntent: false
    })

    const SUPPORT_TOUCH = 'ontouchstart' in window
    const EVENTS = {
        start: SUPPORT_TOUCH ? 'touchstart' : 'mousedown',
        move: SUPPORT_TOUCH ? 'touchmove' : 'mousemove',
        end: SUPPORT_TOUCH ? 'touchend' : 'mouseup'
    }

    // RxJS 애니메이션 함수
    const createAnimation = (from: number, to: number) => {
        return defer(() => {
            const scheduler = animationFrameScheduler
            const start = scheduler.now()
            let animation$ = interval(0, scheduler).pipe(
                map(() => (scheduler.now() - start) / duration),
                takeWhile(progress => progress <= 1)
            )
            animation$ = concat(animation$, of(1)).pipe(
                map(rate => from + (to - from) * rate)
            )
            return animation$
        })
    }
    // 카드 클릭 핸들러
    const handleCardClick = (
        index: number,
        event: React.MouseEvent | React.TouchEvent
    ) => {
        if (!event) return
        // 이벤트 전파 방지
        // event.stopPropagation()

        if (index === currentIndex) {
            // 현재 활성화된 카드를 클릭한 경우
        } else {
            // 다른 카드를 클릭한 경우 - 해당 카드로 이동
            goToIndex(index)
        }
    }

    // 특정 인덱스로 이동 (중앙 정렬)
    const goToIndex = useCallback(
        (index: number) => {
            const clampedIndex = Math.max(0, Math.min(index, itemCount - 1))
            setCurrentIndex(clampedIndex)
            setTranslateX(positionFor(clampedIndex))
        },
        // positionFor는 ref만 읽는다
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [itemCount, gap]
    )

    // 다음으로 이동
    const goToNext = useCallback(() => {
        if (currentIndex < itemCount - 1) {
            goToIndex(currentIndex + 1)
        }
    }, [currentIndex, itemCount, goToIndex])

    // 이전으로 이동
    const goToPrev = useCallback(() => {
        if (currentIndex > 0) {
            goToIndex(currentIndex - 1)
        }
    }, [currentIndex, goToIndex])

    // RxJS 기반 이벤트 스트림 설정
    const streamFactory = useCallback(
        (container: HTMLDivElement) => {
            // 위치 추출 함수
            const toPos = (event: any) => {
                return SUPPORT_TOUCH
                    ? event.changedTouches[0].clientX
                    : event.clientX
            }

            // 이벤트 스트림 생성
            const start$ = fromEvent(container, EVENTS.start).pipe(
                map((e: any) => {
                    // 터치에서 touchstart/touchend를 막으면 카드·참여하기 버튼의 click이 생기지 않는다.
                    if (!SUPPORT_TOUCH) e.preventDefault()
                    const startX = toPos(e)
                    dragStateRef.current = {
                        startX,
                        totalDistance: 0,
                        isDragIntent: false
                    }
                    return startX
                })
            )

            const move$ = fromEvent(container, EVENTS.move).pipe(
                map((e: any) => {
                    e.preventDefault()
                    return toPos(e)
                })
            )

            const end$ = fromEvent(container, EVENTS.end).pipe(
                map((e: any) => {
                    if (!SUPPORT_TOUCH) e.preventDefault()
                    return toPos(e)
                })
            )

            // 드래그 스트림
            const drag$ = start$.pipe(
                switchMap(start =>
                    move$.pipe(
                        throttleTime(16), // 60fps
                        map(move => {
                            const distance = move - start
                            const totalDistance = Math.abs(distance)

                            // 드래그 의도 판단
                            if (totalDistance > clickThreshold) {
                                dragStateRef.current.isDragIntent = true
                            }

                            dragStateRef.current.totalDistance = totalDistance

                            return distance
                        }),
                        takeUntil(end$)
                    )
                ),
                map(distance => ({ distance }))
            )

            // 드롭 스트림 - 드래그와 클릭을 구분
            const drop$ = start$.pipe(
                switchMap(start =>
                    end$.pipe(
                        map(end => ({
                            distance: end - start,
                            totalDistance: dragStateRef.current.totalDistance,
                            isDragIntent: dragStateRef.current.isDragIntent
                        })),
                        first()
                    )
                )
            )

            return { start$, move$, end$, drag$, drop$ }
        },
        [clickThreshold]
    )

    // 목록 수가 바뀌면(공고가 늦게 도착·줄어듦) 현재 카드 번호를 범위 안으로 맞추고,
    // 카드가 DOM에 붙은 뒤(그리기 전) 실제 폭으로 다시 가운데에 둔다.
    const clampedCurrent = Math.max(0, Math.min(currentIndex, itemCount - 1))
    useLayoutEffect(() => {
        if (clampedCurrent !== currentIndex) setCurrentIndex(clampedCurrent)
        setTranslateX(positionFor(clampedCurrent))
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemCount, clampedCurrent, currentIndex])

    useEffect(() => {
        const container = containerRef.current
        if (!container) return

        const { drag$, drop$ } = streamFactory(container)

        // 화면 폭이나 카드 폭(글자 크기)이 바뀌면 다시 가운데에 둔다
        const recenter = () => setTranslateX(positionFor(clampedCurrent))

        // 캐러셀 상태 관리 - 드래그만 처리
        const carousel$ = merge(
            drag$.pipe(map(event => ({ ...event, type: 'drag' }))),
            drop$.pipe(
                filter(event => event.isDragIntent), // 드래그 의도가 있었던 경우만 처리
                map(event => ({ ...event, type: 'drop' }))
            )
        ).pipe(
            scan(
                (store, event) => {
                    const { distance, type } = event

                    if (type === 'drag') {
                        // 드래그 중: 지금 카드의 가운데 위치에서 손가락만큼 옮긴다
                        setIsDragging(true)
                        setTranslateX(positionFor(store.index) + distance)
                        return store
                    }
                    // 드래그 종료: 충분히 밀었으면 옆 카드로, 아니면 제자리 가운데로 돌아온다
                    setIsDragging(false)
                    let tobeIndex = store.index
                    if (Math.abs(distance) >= threshold) {
                        tobeIndex =
                            distance < 0
                                ? Math.min(tobeIndex + 1, itemCount - 1)
                                : Math.max(tobeIndex - 1, 0)
                    }
                    setCurrentIndex(tobeIndex)
                    setTranslateX(positionFor(tobeIndex))
                    return { index: tobeIndex }
                },
                { index: clampedCurrent }
            )
        )

        // 클릭 이벤트 처리 (별도 스트림)
        const click$ = drop$.pipe(
            filter(event => !event.isDragIntent), // 드래그 의도가 없었던 경우만 클릭으로 처리
            tap(() => {
                setIsDragging(false)
                // 컨테이너 클릭 시에는 별도 처리하지 않음
                // 개별 카드 클릭은 onCardClick으로 처리
            })
        )

        // 구독 시작
        subscriptionRef.current = merge(carousel$, click$).subscribe()

        // 리사이즈 옵저버: 컨테이너와 가운데 카드를 함께 본다
        const resizeObserver = new ResizeObserver(recenter)
        resizeObserver.observe(container)
        if (cardRef.current) resizeObserver.observe(cardRef.current)

        return () => {
            if (subscriptionRef.current) {
                subscriptionRef.current.unsubscribe()
            }
            resizeObserver.disconnect()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [itemCount, clampedCurrent, streamFactory, threshold, gap])

    // 자동재생 설정
    useEffect(() => {
        if (autoPlay) {
            autoPlayRef.current = window.setInterval(goToNext, autoPlayInterval)
        }

        return () => {
            if (autoPlayRef.current) {
                window.clearInterval(autoPlayRef.current)
            }
        }
    }, [autoPlay, autoPlayInterval, goToNext])

    // 컴포넌트 언마운트 시 정리
    useEffect(() => {
        return () => {
            if (subscriptionRef.current) {
                subscriptionRef.current.unsubscribe()
            }
            if (autoPlayRef.current) {
                window.clearInterval(autoPlayRef.current)
            }
        }
    }, [])

    return {
        currentIndex,
        translateX,
        goToNext,
        goToPrev,
        goToIndex,
        isDragging,
        containerRef,
        cardRef,
        handleCardClick
    }
}
