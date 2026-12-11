import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSocket } from '@/contexts/SocketContext'
import {
    msUntilNextSlot,
    pastCutoffMinutes,
    pastSlots
} from '@/lib/pastTimeSlots'

// 손가락 입력 뒤 이 시간 안의 마우스 이벤트는 브라우저가 따라 보내는 호환 이벤트로 본다
const TOUCH_MOUSE_GAP_MS = 1000

export function TimePage() {
    return (
        <div className="min-h-full">
            <div className="px-4 py-6">
                <TimePicker />
            </div>
        </div>
    )
}

type TimePickerProps = {
    startHour?: number
    endHour?: number
    slotsPerHour?: 2 | 4
    defaultSelected?: boolean[]
    onChange?: (
        selected: boolean[],
        ranges: Array<{ start: string; end: string }>
    ) => void
}

const TimePicker = ({
    startHour = 8,
    endHour = 24,
    slotsPerHour = 2,
    defaultSelected,
    onChange
}: TimePickerProps) => {
    const { socket, finalState, withSeq } = useSocket()
    const hours = endHour - startHour
    const totalSlots = hours * slotsPerHour
    const [selected, setSelected] = useState<boolean[]>(
        () => defaultSelected ?? Array.from({ length: totalSlots }, () => false)
    )

    // 확정 날짜가 오늘이면 지난 칸은 고를 수 없다(F62). 칸 경계(정각·30분)마다 다시 계산하고,
    // 휴대폰이 잠들었다 깨면 타이머가 늦을 수 있어 화면이 다시 보일 때도 계산한다.
    const [nowMs, setNowMs] = useState(() => Date.now())
    useEffect(() => {
        const timer = window.setTimeout(
            () => setNowMs(Date.now()),
            msUntilNextSlot(nowMs, 60 / slotsPerHour) + 50
        )
        const onVisible = () => {
            if (document.visibilityState === 'visible') setNowMs(Date.now())
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
            window.clearTimeout(timer)
            document.removeEventListener('visibilitychange', onVisible)
        }
    }, [nowMs, slotsPerHour])
    const cutoff = pastCutoffMinutes(finalState?.date, nowMs)
    const past = useMemo(
        () => pastSlots(totalSlots, startHour, slotsPerHour, cutoff),
        [cutoff, slotsPerHour, startHour, totalSlots]
    )
    const firstOpenSlot = past.indexOf(false)
    const [isDragging, setIsDragging] = useState(false)
    const [dragModeSelect, setDragModeSelect] = useState(true)
    const containerRef = useRef<HTMLDivElement | null>(null)

    // row 기준으로 slot index를 계산
    const clampIndex = useCallback(
        (index: number) => Math.max(0, Math.min(totalSlots - 1, index)),
        [totalSlots]
    )

    // 마우스·손가락 위치(y)에서 칸 번호를 계산한다. 칸이 틈 없이 44px 씩 이어 붙어 있어서(C-FU10)
    // 목록 테두리 안쪽을 칸 수로 나누면 칸 경계와 정확히 맞는다.
    const getIndexFromClientY = useCallback(
        (clientY: number) => {
            const track = containerRef.current
            const rect = track?.getBoundingClientRect()
            if (!track || !rect) return 0
            const border =
                (track.firstElementChild as HTMLElement | null)?.clientTop ?? 0
            const y = clientY - rect.top - border
            const ratio = Math.max(
                0,
                Math.min(1, y / (rect.height - border * 2))
            )
            return clampIndex(Math.floor(ratio * totalSlots))
        },
        [clampIndex, totalSlots]
    )

    const setSlot = useCallback(
        (index: number, value: boolean) => {
            if (past[index]) return
            setSelected(prev => {
                const next = [...prev]
                next[index] = value
                return next
            })
        },
        [past]
    )

    const formatTime = useCallback(
        (slotIndex: number) => {
            const minutesPerSlot = 60 / slotsPerHour
            const totalMinutes = startHour * 60 + slotIndex * minutesPerSlot
            const hh = Math.floor(totalMinutes / 60)
            const mm = totalMinutes % 60
            return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
        },
        [slotsPerHour, startHour]
    )

    const ranges = useMemo(() => {
        const result: Array<{ start: string; end: string }> = []
        let i = 0
        while (i < selected.length) {
            if (!selected[i]) {
                i += 1
                continue
            }
            const startIdx = i
            while (i < selected.length && selected[i]) i += 1
            const endIdx = i - 1
            result.push({
                start: formatTime(startIdx),
                end: formatTime(endIdx + 1)
            })
        }
        return result
    }, [formatTime, selected])

    useEffect(() => {
        onChange?.(selected, ranges)
    }, [onChange, ranges, selected])

    // 끌기를 시작했는지. 창 전체의 mouseup·touchend 를 듣기 때문에, 끌지 않았는데 다른 곳(다음 버튼·채팅)에서
    // 손을 떼도 pick-times 를 보냈다(C-BV2). 이 칸 목록에서 누른 뒤에 뗄 때만 보낸다.
    const draggingRef = useRef(false)
    // 마지막 손가락 입력 시각. 톡 누르면 브라우저가 touchend 뒤에 mousedown 을 한 번 더 보내
    // 방금 고른 칸이 다시 풀렸다. 손가락 입력 직후의 마우스 이벤트는 무시한다.
    const lastTouchAt = useRef(0)
    useEffect(() => {
        const handleMouseUp = (e: Event) => {
            if (e.type !== 'mouseup') lastTouchAt.current = Date.now()
            if (!draggingRef.current) return
            draggingRef.current = false
            setIsDragging(false)
            // 드래그 종료 시 서버에 전송
            const times = ranges.map(r => `${r.start}–${r.end}`)
            socket?.emit('pick-times', withSeq({ times }))
        }
        window.addEventListener('mouseup', handleMouseUp)
        window.addEventListener('touchend', handleMouseUp)
        window.addEventListener('touchcancel', handleMouseUp)
        return () => {
            window.removeEventListener('mouseup', handleMouseUp)
            window.removeEventListener('touchend', handleMouseUp)
            window.removeEventListener('touchcancel', handleMouseUp)
        }
    }, [ranges, socket, withSeq])

    // row 기준으로 slot 선택
    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        if (Date.now() - lastTouchAt.current < TOUCH_MOUSE_GAP_MS) return
        const index = getIndexFromClientY(e.clientY)
        if (past[index]) return
        const willSelect = !selected[index]
        setDragModeSelect(willSelect)
        draggingRef.current = true
        setIsDragging(true)
        setSlot(index, willSelect)
    }

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging) return
        const index = getIndexFromClientY(e.clientY)
        setSlot(index, dragModeSelect)
    }

    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        lastTouchAt.current = Date.now()
        const touch = e.touches[0]
        if (!touch) return
        const index = getIndexFromClientY(touch.clientY)
        if (past[index]) return
        const willSelect = !selected[index]
        setDragModeSelect(willSelect)
        draggingRef.current = true
        setIsDragging(true)
        setSlot(index, willSelect)
    }

    const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
        if (!isDragging) return
        const touch = e.touches[0]
        if (!touch) return
        const index = getIndexFromClientY(touch.clientY)
        setSlot(index, dragModeSelect)
    }

    const clearAll = () =>
        setSelected(Array.from({ length: totalSlots }, () => false))

    // 키보드 선택(WAI-ARIA listbox 다중 선택): ↑/↓로 칸 이동, Space/Enter로 칸 선택·해제,
    // Shift+↑/↓는 이동하면서 지나간 칸을 같은 상태로 칠한다(드래그와 같음). 바뀔 때마다 서버에 보낸다.
    const [activeSlot, setActiveSlot] = useState(0)
    const pendingEmit = useRef(false)
    useEffect(() => {
        if (!pendingEmit.current) return
        pendingEmit.current = false
        socket?.emit(
            'pick-times',
            withSeq({ times: ranges.map(r => `${r.start}–${r.end}`) })
        )
    }, [ranges, socket, withSeq])
    const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
        const step =
            e.key === 'ArrowDown'
                ? 1
                : e.key === 'ArrowUp'
                  ? -1
                  : e.key === 'PageDown'
                    ? slotsPerHour
                    : e.key === 'PageUp'
                      ? -slotsPerHour
                      : 0
        if (step !== 0) {
            e.preventDefault()
            const next = clampIndex(activeSlot + step)
            if (e.shiftKey) {
                const value = selected[activeSlot]
                pendingEmit.current = true
                setSelected(prev => {
                    const copy = [...prev]
                    const [a, b] = [activeSlot, next].sort((x, y) => x - y)
                    for (let i = a; i <= b; i++) if (!past[i]) copy[i] = value
                    return copy
                })
            }
            setActiveSlot(next)
            return
        }
        if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault()
            setActiveSlot(
                e.key === 'Home' ? Math.max(0, firstOpenSlot) : totalSlots - 1
            )
            return
        }
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            if (past[activeSlot]) return
            pendingEmit.current = true
            setSlot(activeSlot, !selected[activeSlot])
        }
    }
    // 고른 칸이 지나면 선택을 풀고 서버에 다시 보낸다. 지난 칸이 남으면 Socket 이 거절한다.
    // 키보드 위치도 지난 칸이면 첫 빈 칸으로 옮긴다.
    useEffect(() => {
        if (selected.some((v, i) => v && past[i])) {
            pendingEmit.current = true
            setSelected(prev => prev.map((v, i) => v && !past[i]))
        }
        if (past[activeSlot] && firstOpenSlot >= 0) setActiveSlot(firstOpenSlot)
    }, [activeSlot, firstOpenSlot, past, selected])
    useEffect(() => {
        document
            .getElementById(`time-slot-${activeSlot}`)
            ?.scrollIntoView({ block: 'nearest' })
    }, [activeSlot])

    return (
        <div className="shadow-drop-1 border-gray-2 rounded-14 border bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-8">
                <button
                    type="button"
                    onClick={() => {
                        pendingEmit.current = true
                        clearAll()
                    }}
                    className="bg-gray-2 text-gray-7 text-caption-medium hover:bg-gray-3 min-h-44 rounded-full px-12 py-1">
                    전체 해제
                </button>
                {firstOpenSlot !== 0 && (
                    <p className="text-caption-medium text-gray-6 text-right whitespace-pre-line">
                        {firstOpenSlot < 0
                            ? '오늘은 고를 수 있는 시간이 없어요.\n모두 준비하면 날짜를 다시 정해요.'
                            : `오늘은 ${formatTime(firstOpenSlot)}부터 고를 수 있어요.`}
                    </p>
                )}
            </div>

            {/* Track */}
            <div className="flex flex-row select-none">
                {/* Hour markers: 칸 목록과 같은 줄 구조(테두리·여백·칸 높이)를 써서
                    정시 라벨이 그 시각 칸의 윗선에 정확히 맞는다(시안 대조 27번).
                    그림일 뿐이라 누름을 받지 않는다. 첫 라벨이 위 '전체 해제' 아래 끝을 덮고 있었다(C-FU6) */}
                <div
                    aria-hidden="true"
                    className="text-caption-medium text-gray-6 pointer-events-none grid shrink-0 border border-transparent px-1 pr-8"
                    style={{
                        gridTemplateRows: `repeat(${totalSlots}, 1fr)`
                    }}>
                    {Array.from({ length: totalSlots }).map((_, i) => (
                        <div
                            key={i}
                            className="relative h-44">
                            {i % slotsPerHour === 0 && (
                                <span className="invisible">00:00</span>
                            )}
                            {i % slotsPerHour === 0 && (
                                <span className="absolute top-0 right-0 -translate-y-1/2 leading-none">
                                    {formatTime(i)}
                                </span>
                            )}
                            {i === totalSlots - 1 && (
                                <span className="absolute right-0 bottom-0 translate-y-1/2 leading-none">
                                    {formatTime(totalSlots)}
                                </span>
                            )}
                        </div>
                    ))}
                </div>
                {/* Slots Grid */}
                <div
                    ref={containerRef}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    className="w-full">
                    <div
                        role="listbox"
                        aria-multiselectable="true"
                        aria-label="가능한 시간대 (위아래 방향키로 이동, 스페이스로 선택)"
                        aria-activedescendant={`time-slot-${activeSlot}`}
                        tabIndex={0}
                        onKeyDown={handleKeyDown}
                        className="bg-gray-1 border-gray-2 rounded-8 grid h-full border px-1"
                        style={{
                            gridTemplateRows: `repeat(${totalSlots}, 1fr)`
                        }}>
                        {Array.from({ length: totalSlots }).map((_, i) => {
                            const isSelected = selected[i]
                            const isPast = past[i]
                            // 누르는 칸(option)은 44px 로 틈 없이 붙이고, 보이는 막대는 위아래 1px 씩 안쪽에
                            // 그려 막대 사이 2px 틈을 그대로 둔다(C-FU10). 틈을 눌러도 가까운 칸이 받는다.
                            return (
                                <div
                                    key={i}
                                    id={`time-slot-${i}`}
                                    role="option"
                                    aria-selected={isSelected}
                                    aria-disabled={isPast || undefined}
                                    aria-label={`${formatTime(i)}–${formatTime(i + 1)}${isPast ? ', 지난 시각' : ''}`}
                                    className={
                                        'group h-44 py-1' +
                                        (isPast ? ' cursor-not-allowed' : '')
                                    }>
                                    <div
                                        className={
                                            `rounded-6 h-full transition-colors duration-75 ` +
                                            (isPast
                                                ? 'bg-gray-1 border-gray-2 border border-dashed'
                                                : isSelected
                                                  ? 'bg-primary-main'
                                                  : 'bg-gray-2 group-hover:bg-gray-3') +
                                            (i === activeSlot
                                                ? ' [[role=listbox]:focus-visible_&]:ring-gray-8 [[role=listbox]:focus-visible_&]:ring-2'
                                                : '')
                                        }
                                    />
                                </div>
                            )
                        })}
                    </div>
                </div>
            </div>

            {/* Selected ranges summary */}
            <div className="mt-4">
                <p
                    className="text-body2-medium text-gray-7"
                    aria-live="polite">
                    {ranges.length === 0
                        ? '시간대를 드래그하여 선택하세요.'
                        : `선택한 시간대: ${ranges.map(r => `${r.start}–${r.end}`).join(', ')}`}
                </p>
            </div>
        </div>
    )
}
