import { useEffect, useId, useRef, useState } from 'react'
import { TimeGrayIcon } from '@/assets/icons'
import { useSocket } from '@/contexts/SocketContext'
import { useNow } from '@/hooks/useNow'
import { useAuthStore } from '@/store/authStore'
import {
    formatRemaining,
    myExtendsLeft,
    recoordinateTargets,
    remainingMs,
    spokenRemaining
} from '@/lib/stageTimer'

// 낭독기에 남은 시간을 알려 줄 때(초). 매초 읽으면 시끄러워서 이때만 읽는다
const ANNOUNCE_AT = [60, 10]

// 조율 단계의 남은 시간, '+30초'(연장), '다시 고르기'(앞 단계로 돌아가기).
// 마감은 서버가 정하고, 시간이 끝나면 서버가 다음 단계로 넘긴다.
export function StageTimerBar() {
    const {
        stageTimer,
        extendStage,
        recoordinate,
        stage,
        stageSeq,
        matchType
    } = useSocket()
    const now = useNow(1000)
    const myId = useAuthStore(s => s.userId)
    const [announce, setAnnounce] = useState('')
    // 연장을 보낸 뒤 서버 답(stage-timer)이 올 때까지 다시 못 누르게 한다
    const [extending, setExtending] = useState(false)
    const announced = useRef<Set<number>>(new Set())
    const [menuOpen, setMenuOpen] = useState(false)
    const [confirming, setConfirming] = useState<{
        stage: string
        label: string
    } | null>(null)
    const menuId = useId()
    const confirmTextId = useId()
    const toggleRef = useRef<HTMLButtonElement>(null)
    const goBackRef = useRef<HTMLButtonElement>(null)
    // 고른 단계 확인으로 바뀌면 누른 버튼이 사라지므로 '돌아가기'로 초점을 옮긴다(확인 문구도 같이 읽힌다)
    useEffect(() => {
        if (confirming) goBackRef.current?.focus()
    }, [confirming])
    const closeMenu = () => {
        setMenuOpen(false)
        setConfirming(null)
        toggleRef.current?.focus()
    }
    const left = stageTimer ? remainingMs(stageTimer, now) : 0
    const leftSec = Math.ceil(left / 1000)
    // 번호를 보내는 Socket 만 재조율을 안다(옛 Socket 이면 버튼을 숨긴다)
    const targets = stageSeq > 0 ? recoordinateTargets(matchType, stage) : []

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
    // 단계가 바뀌면 열어 둔 다시 고르기 목록을 닫는다
    useEffect(() => {
        setMenuOpen(false)
        setConfirming(null)
    }, [stageSeq])
    useEffect(() => {
        if (!stageTimer) return
        const at = ANNOUNCE_AT.find(
            s => leftSec <= s && leftSec > s - 2 && !announced.current.has(s)
        )
        if (at === undefined) return
        announced.current.add(at)
        setAnnounce(`남은 시간 ${spokenRemaining(at * 1000)}`)
    }, [leftSec, stageTimer])

    if (!stageTimer && targets.length === 0) return null
    const ended = left <= 0
    const extendLabel = stageTimer ? spokenRemaining(stageTimer.extendMs) : ''
    const extendsLeft = stageTimer ? myExtendsLeft(stageTimer, myId) : 0
    const urgent = !ended && leftSec <= 30
    return (
        <div className="rounded-12 mb-20 flex flex-col bg-white px-16 py-6">
            <div className="flex min-h-44 flex-row items-center justify-between gap-8">
                {stageTimer ? (
                    <p
                        role="timer"
                        aria-live="off"
                        aria-label={
                            ended
                                ? '시간이 끝났어요'
                                : `남은 시간 ${spokenRemaining(left)}`
                        }
                        className="flex shrink-0 flex-row items-center gap-6">
                        <TimeGrayIcon />
                        {/* 320px 폭에서는 연장 버튼 자리를 위해 '남은 시간' 글자를 뺀다(시계 아이콘과 숫자로 충분) */}
                        <span
                            className={`text-caption-medium text-gray-7 whitespace-nowrap ${ended ? '' : 'max-[359px]:hidden'}`}>
                            {ended ? '시간이 끝났어요' : '남은 시간'}
                        </span>
                        {!ended && (
                            <span
                                className={`text-body2-semibold tabular-nums ${urgent ? 'text-primary-700' : 'text-gray-7'}`}>
                                {formatRemaining(left)}
                            </span>
                        )}
                    </p>
                ) : (
                    <span />
                )}
                <div className="flex flex-row items-center">
                    {stageTimer && !ended && extendsLeft > 0 && (
                        <button
                            type="button"
                            disabled={extending}
                            aria-label={`+${extendLabel} 늘리기, ${extendsLeft}번 남음`}
                            onClick={() => {
                                setExtending(true)
                                extendStage()
                            }}
                            className="text-caption-medium text-gray-7 min-h-44 px-8 whitespace-nowrap">
                            <span className="underline">+{extendLabel}</span>
                            <span className="text-gray-5 ml-2">
                                ({extendsLeft}번 남음)
                            </span>
                        </button>
                    )}
                    {stageTimer && !ended && extendsLeft <= 0 && (
                        // 다 쓰면 숨기지 않고 왜 못 누르는지 남긴다
                        <span className="text-caption-medium text-gray-5 px-8 whitespace-nowrap">
                            연장 다 썼어요
                        </span>
                    )}
                    {targets.length > 0 && (
                        <button
                            ref={toggleRef}
                            type="button"
                            aria-expanded={menuOpen}
                            aria-controls={menuId}
                            onClick={() => {
                                setMenuOpen(v => !v)
                                setConfirming(null)
                            }}
                            className="text-caption-medium text-gray-7 min-h-44 px-8 whitespace-nowrap underline">
                            다시 고르기
                        </button>
                    )}
                </div>
            </div>
            {menuOpen && targets.length > 0 && (
                <div
                    id={menuId}
                    onKeyDown={e => {
                        if (e.key === 'Escape') {
                            e.stopPropagation()
                            closeMenu()
                        }
                    }}
                    className="border-gray-2 flex flex-col gap-4 border-t pt-8 pb-4">
                    {confirming ? (
                        <>
                            <p
                                id={confirmTextId}
                                className="text-caption-medium text-gray-7 py-4">
                                {`${confirming.label.replace(' 다시 고르기', '')}부터 다시 골라요. 모두의 준비가 풀려요.`}
                            </p>
                            <div className="flex flex-row gap-8">
                                <button
                                    ref={goBackRef}
                                    type="button"
                                    aria-describedby={confirmTextId}
                                    onClick={() => {
                                        recoordinate(confirming.stage)
                                        closeMenu()
                                    }}
                                    className="bg-primary-700 text-body2-semibold rounded-12 min-h-44 flex-1 text-white">
                                    돌아가기
                                </button>
                                <button
                                    type="button"
                                    onClick={closeMenu}
                                    className="bg-gray-1 text-body2-semibold text-gray-7 rounded-12 min-h-44 flex-1">
                                    취소
                                </button>
                            </div>
                        </>
                    ) : (
                        <ul className="flex flex-col">
                            {targets.map(t => (
                                <li key={t.stage}>
                                    <button
                                        type="button"
                                        onClick={() => setConfirming(t)}
                                        className="text-body2-medium text-gray-7 min-h-44 w-full text-left">
                                        {t.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            )}
            <span
                className="sr-only"
                aria-live="polite">
                {announce}
            </span>
        </div>
    )
}
