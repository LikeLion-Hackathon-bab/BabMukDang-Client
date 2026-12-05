import { useEffect } from 'react'
import { useNow } from '@/hooks/useNow'
import {
    HOURS_12,
    MERIDIEMS,
    MINUTES,
    MeetingTimeParts,
    Meridiem,
    fromMeetingAt,
    isHourDisabled,
    isMeridiemDisabled,
    earliestOpenMinute,
    isMinuteDisabled,
    normalizeMeetingAt,
    toMeetingAt
} from './announcementMeetingTime'

const SELECT_CLASS =
    'text-body1-medium text-gray-8 h-44 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-center [text-align-last:center] disabled:cursor-default'

// 피그마 1614:15163 '시간' 한 줄: 오전/오후 · 시 · 분. 날짜는 오늘(한국 시각)로 정한다.
// 휴대폰에서는 기본 select가 휠·목록 선택기로 열려 손으로 고르기 쉽다. 오늘 이미 지난 칸은 막는다.
export function MeetingTimeSelect({
    value,
    onChange,
    labelledBy,
    keep
}: {
    value: string
    onChange: (meetingAt: string) => void
    labelledBy: string
    // 수정 화면: 이 값(지금 공고의 시간)은 날짜가 오늘이 아니어도 바꾸지 않는다.
    // 고치지 않은 시간이 몰래 바뀌어 참여가 풀리면 안 된다(E2E-11)
    keep?: string
}) {
    const now = useNow(30_000)
    const parts: MeetingTimeParts = fromMeetingAt(value) ?? {
        meridiem: 'AM',
        hour12: 12,
        minute: 0
    }
    // 날짜가 오늘이 아니면 오늘 기본값으로 맞춘다(R1). now가 바뀔 때(1분 주기·탭 복귀)마다 본다
    useEffect(() => {
        if (keep && value === keep) return
        const normalized = normalizeMeetingAt(value, now)
        if (normalized !== value) onChange(normalized)
    }, [value, now, onChange, keep])
    // 분을 직접 고를 때는 그대로, 오전/오후·시를 바꿀 때는 지난 분이면 가장 이른 분으로(R4)
    const update = (next: Partial<MeetingTimeParts>) => {
        const merged = { ...parts, ...next }
        const adjusted =
            next.minute === undefined ? earliestOpenMinute(merged, now) : merged
        onChange(toMeetingAt(adjusted, now))
    }
    return (
        <div
            role="group"
            aria-labelledby={labelledBy}
            className="rounded-6 bg-gray-1 flex items-center px-8">
            <select
                aria-label="오전 오후"
                className={SELECT_CLASS}
                value={parts.meridiem}
                onChange={e =>
                    update({ meridiem: e.target.value as Meridiem })
                }>
                {MERIDIEMS.map(m => (
                    <option
                        key={m.value}
                        value={m.value}
                        disabled={isMeridiemDisabled(m.value, now)}>
                        {m.label}
                    </option>
                ))}
            </select>
            <select
                aria-label="시"
                className={SELECT_CLASS}
                value={parts.hour12}
                onChange={e => update({ hour12: Number(e.target.value) })}>
                {HOURS_12.map(h => (
                    <option
                        key={h}
                        value={h}
                        disabled={isHourDisabled(parts.meridiem, h, now)}>
                        {h}
                    </option>
                ))}
            </select>
            <select
                aria-label="분"
                className={SELECT_CLASS}
                value={parts.minute}
                onChange={e => update({ minute: Number(e.target.value) })}>
                {MINUTES.map(m => (
                    <option
                        key={m}
                        value={m}
                        disabled={isMinuteDisabled(
                            { ...parts, minute: m },
                            now
                        )}>
                        {String(m).padStart(2, '0')}
                    </option>
                ))}
            </select>
        </div>
    )
}
