import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSocket } from '@/contexts/SocketContext'

export function TimePage() {
    return (
        <div className="min-h-screen">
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
    const { socket } = useSocket()
    const hours = endHour - startHour
    const totalSlots = hours * slotsPerHour
    const [selected, setSelected] = useState<boolean[]>(
        () => defaultSelected ?? Array.from({ length: totalSlots }, () => false)
    )
    const [isDragging, setIsDragging] = useState(false)
    const [dragModeSelect, setDragModeSelect] = useState(true)
    const containerRef = useRef<HTMLDivElement | null>(null)

    // row 기준으로 slot index를 계산
    const clampIndex = useCallback(
        (index: number) => Math.max(0, Math.min(totalSlots - 1, index)),
        [totalSlots]
    )

    // row 기준으로 마우스 위치에서 slot index를 계산
    const getIndexFromClientY = useCallback(
        (clientY: number) => {
            const rect = containerRef.current?.getBoundingClientRect()
            if (!rect) return 0
            const y = clientY - rect.top
            const ratio = Math.max(0, Math.min(1, y / rect.height))
            return clampIndex(Math.floor(ratio * totalSlots))
        },
        [clampIndex, totalSlots]
    )

    const setSlot = useCallback((index: number, value: boolean) => {
        setSelected(prev => {
            const next = [...prev]
            next[index] = value
            return next
        })
    }, [])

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

    useEffect(() => {
        const handleMouseUp = () => {
            setIsDragging(false)
            // 드래그 종료 시 서버에 전송
            const times = ranges.map(r => `${r.start}–${r.end}`)
            socket?.emit('pick-times', { times })
        }
        window.addEventListener('mouseup', handleMouseUp)
        window.addEventListener('touchend', handleMouseUp)
        return () => {
            window.removeEventListener('mouseup', handleMouseUp)
            window.removeEventListener('touchend', handleMouseUp)
        }
    }, [ranges, socket])

    // row 기준으로 slot 선택
    const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
        const index = getIndexFromClientY(e.clientY)
        const willSelect = !selected[index]
        setDragModeSelect(willSelect)
        setIsDragging(true)
        setSlot(index, willSelect)
    }

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        if (!isDragging) return
        const index = getIndexFromClientY(e.clientY)
        setSlot(index, dragModeSelect)
    }

    const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
        const touch = e.touches[0]
        if (!touch) return
        const index = getIndexFromClientY(touch.clientY)
        const willSelect = !selected[index]
        setDragModeSelect(willSelect)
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
        socket?.emit('pick-times', {
            times: ranges.map(r => `${r.start}–${r.end}`)
        })
    }, [ranges, socket])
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
                    for (let i = a; i <= b; i++) copy[i] = value
                    return copy
                })
            }
            setActiveSlot(next)
            return
        }
        if (e.key === 'Home' || e.key === 'End') {
            e.preventDefault()
            setActiveSlot(e.key === 'Home' ? 0 : totalSlots - 1)
            return
        }
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault()
            pendingEmit.current = true
            setSlot(activeSlot, !selected[activeSlot])
        }
    }
    useEffect(() => {
        document
            .getElementById(`time-slot-${activeSlot}`)
            ?.scrollIntoView({ block: 'nearest' })
    }, [activeSlot])

    return (
        <div className="shadow-drop-1 border-gray-2 rounded-xl border bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
                <button
                    type="button"
                    onClick={() => {
                        pendingEmit.current = true
                        clearAll()
                    }}
                    className="bg-gray-2 text-gray-7 text-caption-medium hover:bg-gray-3 min-h-44 rounded-full px-12 py-1">
                    전체 해제
                </button>
            </div>

            {/* Track */}
            <div className="flex flex-row select-none">
                {/* Hour markers: 칸 목록과 같은 줄 구조(테두리·여백·간격·칸 높이)를 써서
                    정시 라벨이 그 시각 칸의 윗선에 정확히 맞는다(시안 대조 27번) */}
                <div
                    aria-hidden="true"
                    className="text-caption-medium text-gray-6 grid shrink-0 gap-0.5 border border-transparent p-1 pr-8"
                    style={{
                        gridTemplateRows: `repeat(${totalSlots}, 1fr)`
                    }}>
                    {Array.from({ length: totalSlots }).map((_, i) => (
                        <div
                            key={i}
                            className="relative h-24">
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
                        className="bg-gray-1 border-gray-2 grid h-full gap-0.5 rounded-md border p-1"
                        style={{
                            gridTemplateRows: `repeat(${totalSlots}, 1fr)`
                        }}>
                        {Array.from({ length: totalSlots }).map((_, i) => {
                            const isSelected = selected[i]
                            return (
                                <div
                                    key={i}
                                    id={`time-slot-${i}`}
                                    role="option"
                                    aria-selected={isSelected}
                                    aria-label={`${formatTime(i)}–${formatTime(i + 1)}`}
                                    className={
                                        `h-24 rounded-sm transition-colors duration-75 ` +
                                        (isSelected
                                            ? 'bg-primary-main'
                                            : 'bg-gray-2 hover:bg-gray-3') +
                                        (i === activeSlot
                                            ? ' [[role=listbox]:focus-visible_&]:ring-gray-8 [[role=listbox]:focus-visible_&]:ring-2'
                                            : '')
                                    }
                                />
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
