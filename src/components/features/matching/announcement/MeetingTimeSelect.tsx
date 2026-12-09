import { useEffect } from 'react'
import { useNow } from '@/hooks/useNow'
import {
    HOURS_12,
    MERIDIEMS,
    MINUTES,
    MeetingDay,
    MeetingTimeParts,
    Meridiem,
    fromMeetingAt,
    isDayDisabled,
    isHourDisabled,
    isMeridiemDisabled,
    earliestOpenMinute,
    earliestOpenSlot,
    isMinuteDisabled,
    kstToday,
    meetingDayOf,
    normalizeMeetingAt,
    recruitDeadlineCopy,
    toMeetingAt
} from './announcementMeetingTime'

const DAYS: { value: MeetingDay; label: string }[] = [
    { value: 0, label: '오늘' },
    { value: 1, label: '내일' }
]

// 'YYYY-MM-DD' → '12월 5일'
function shortDate(date: string) {
    return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`
}

const SELECT_CLASS =
    'text-body1-medium text-gray-8 h-44 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent text-center [text-align-last:center] disabled:cursor-default'

// 피그마 1614:15163 '시간' 한 줄: 오전/오후 · 시 · 분. 그 위에 오늘/내일을 고른다(N-B3).
// 휴대폰에서는 기본 select가 휠·목록 선택기로 열려 손으로 고르기 쉽다. 지금부터 40분이 안 남은 칸은 막는다(N-B2).
// 아래에 모집이 언제 끝나는지 알려 준다.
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
    const day: MeetingDay = meetingDayOf(value, now) ?? 0
    // 날짜가 오늘·내일이 아니면 기본값으로 맞춘다(R1). now가 바뀔 때(1분 주기·탭 복귀)마다 본다
    useEffect(() => {
        if (keep && value === keep) return
        const normalized = normalizeMeetingAt(value, now)
        if (normalized !== value) onChange(normalized)
    }, [value, now, onChange, keep])
    // 분을 직접 고를 때는 그대로, 오전/오후·시를 바꿀 때는 지난 분이면 가장 이른 분으로(R4)
    const update = (next: Partial<MeetingTimeParts>) => {
        const merged = { ...parts, ...next }
        const adjusted =
            next.minute === undefined
                ? earliestOpenMinute(merged, now, day)
                : merged
        onChange(toMeetingAt(adjusted, now, day))
    }
    // 오늘/내일을 바꾸면 시·분은 두고, 그 날 고를 수 없는 시각이면 가장 이른 시각으로
    const pickDay = (next: MeetingDay) =>
        onChange(toMeetingAt(earliestOpenSlot(parts, now, next), now, next))
    const deadlineCopy = recruitDeadlineCopy(value, now)
    return (
        <div className="flex flex-col gap-6">
            <div
                role="radiogroup"
                aria-label="만날 날짜"
                className="flex items-center gap-8">
                {DAYS.map(d => {
                    const selected = d.value === day
                    return (
                        <button
                            key={d.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={isDayDisabled(d.value, now)}
                            onClick={() => pickDay(d.value)}
                            // 고른 칸 글자는 primary-800(primary-200 위 6.3:1). primary-700 은 4.1:1 로 14px 글자 기준 4.5:1 에 못 미쳤다
                            className={`rounded-6 text-body2-medium flex h-32 flex-1 items-center justify-center gap-4 disabled:opacity-40 ${
                                selected
                                    ? 'bg-primary-200 text-primary-800'
                                    : 'bg-gray-1 text-gray-7'
                            }`}>
                            {d.label}
                            <span className="text-caption-medium">
                                {shortDate(kstToday(now, d.value))}
                            </span>
                        </button>
                    )
                })}
            </div>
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
                            disabled={isMeridiemDisabled(m.value, now, day)}>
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
                            disabled={isHourDisabled(
                                parts.meridiem,
                                h,
                                now,
                                day
                            )}>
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
                                now,
                                day
                            )}>
                            {String(m).padStart(2, '0')}
                        </option>
                    ))}
                </select>
            </div>
            {deadlineCopy && (
                <p
                    className="text-caption-medium text-gray-6"
                    aria-live="polite">
                    {deadlineCopy}
                </p>
            )}
        </div>
    )
}
