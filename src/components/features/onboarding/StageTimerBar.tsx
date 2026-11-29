import { useEffect, useRef, useState } from 'react'
import { TimeGrayIcon } from '@/assets/icons'
import { useSocket } from '@/contexts/SocketContext'
import { useNow } from '@/hooks/useNow'
import { formatRemaining, remainingMs, spokenRemaining } from '@/lib/stageTimer'

// 낭독기에 남은 시간을 알려 줄 때(초). 매초 읽으면 시끄러워서 이때만 읽는다
const ANNOUNCE_AT = [60, 10]

// 조율 단계의 남은 시간과 '1분 더'. 마감은 서버가 정하고, 시간이 끝나면 서버가 다음 단계로 넘긴다.
export function StageTimerBar() {
    const { stageTimer, extendStage } = useSocket()
    const now = useNow(1000)
    const [announce, setAnnounce] = useState('')
    // '1분 더'를 보낸 뒤 서버 답(stage-timer)이 올 때까지 다시 못 누르게 한다
    const [extending, setExtending] = useState(false)
    const announced = useRef<Set<number>>(new Set())
    const left = stageTimer ? remainingMs(stageTimer, now) : 0
    const leftSec = Math.ceil(left / 1000)

    // 새 마감(단계 전환, 연장)이 오면 다시 알릴 수 있게 비운다
    useEffect(() => {
        announced.current = new Set()
        setAnnounce('')
        setExtending(false)
    }, [stageTimer?.deadlineAt])
    // 거절되어 마감이 그대로면 잠시 뒤 다시 누를 수 있게 한다
    useEffect(() => {
        if (!extending) return
        const t = setTimeout(() => setExtending(false), 5000)
        return () => clearTimeout(t)
    }, [extending])
    useEffect(() => {
        if (!stageTimer) return
        const at = ANNOUNCE_AT.find(
            s => leftSec <= s && leftSec > s - 2 && !announced.current.has(s)
        )
        if (at === undefined) return
        announced.current.add(at)
        setAnnounce(`남은 시간 ${spokenRemaining(at * 1000)}`)
    }, [leftSec, stageTimer])

    if (!stageTimer) return null
    const ended = left <= 0
    const urgent = !ended && leftSec <= 30
    return (
        <div className="rounded-12 mb-20 flex min-h-44 flex-row items-center justify-between bg-white px-16 py-6">
            <p
                role="timer"
                aria-live="off"
                aria-label={
                    ended
                        ? '시간이 끝났어요'
                        : `남은 시간 ${spokenRemaining(left)}`
                }
                className="flex flex-row items-center gap-6">
                <TimeGrayIcon />
                <span className="text-caption-medium text-gray-7">
                    {ended ? '시간이 끝났어요' : '남은 시간'}
                </span>
                {!ended && (
                    <span
                        className={`text-body2-semibold tabular-nums ${urgent ? 'text-primary-700' : 'text-gray-7'}`}>
                        {formatRemaining(left)}
                    </span>
                )}
            </p>
            {!stageTimer.extended && !ended && (
                <button
                    type="button"
                    disabled={extending}
                    onClick={() => {
                        setExtending(true)
                        extendStage()
                    }}
                    className="text-caption-medium text-gray-7 min-h-44 px-8 underline">
                    1분 더
                </button>
            )}
            <span
                className="sr-only"
                aria-live="polite">
                {announce}
            </span>
        </div>
    )
}
