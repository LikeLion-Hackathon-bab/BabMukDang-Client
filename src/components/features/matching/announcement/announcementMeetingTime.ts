import { kstParts, parseServerTime } from '@/lib/serverTime'

// 공고 추가 시트의 '시간' 입력(피그마 1614:15163: 오전/오후 · 시 · 분 한 줄, 날짜 없음).
// 공고는 만든 뒤 2시간이면 모집이 끝나는 즉흥 모임이라(F36, contracts/post-status.md) 날짜는 오늘(한국 시각)로 고정한다.
// 서버에 보내는 값은 예전 datetime-local과 같은 'YYYY-MM-DDTHH:mm'(KST 벽시계, 오프셋 없음)이다.

export type Meridiem = 'AM' | 'PM'
export type MeetingTimeParts = {
    meridiem: Meridiem
    hour12: number
    minute: number
}

export const MERIDIEMS: { value: Meridiem; label: string }[] = [
    { value: 'AM', label: '오전' },
    { value: 'PM', label: '오후' }
]
// 시안 순서대로 12, 1, …, 11. 오전 12시 = 0시, 오후 12시 = 12시
export const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
export const MINUTE_STEP = 5
export const MINUTES = Array.from(
    { length: 60 / MINUTE_STEP },
    (_, i) => i * MINUTE_STEP
)

const pad = (n: number) => String(n).padStart(2, '0')

export function to24h({
    meridiem,
    hour12
}: Pick<MeetingTimeParts, 'meridiem' | 'hour12'>) {
    return (hour12 % 12) + (meridiem === 'PM' ? 12 : 0)
}

// 오늘(한국 시각) 날짜 'YYYY-MM-DD'
export function kstToday(now: number) {
    const { year, month, day } = kstParts(new Date(now))
    return `${year}-${pad(month)}-${pad(day)}`
}

export function toMeetingAt(parts: MeetingTimeParts, now: number) {
    return `${kstToday(now)}T${pad(to24h(parts))}:${pad(parts.minute)}`
}

// 'YYYY-MM-DDTHH:mm(:ss)' → 오전/오후·시·분. 형식이 다르면 null
export function fromMeetingAt(value: string): MeetingTimeParts | null {
    const m = /T(\d{2}):(\d{2})/.exec(value)
    if (!m) return null
    const hour = Number(m[1])
    const minute = Number(m[2])
    if (hour > 23 || minute > 59) return null
    return {
        meridiem: hour >= 12 ? 'PM' : 'AM',
        hour12: hour % 12 === 0 ? 12 : hour % 12,
        minute
    }
}

// 오늘 h:m(한국 시각)이 이미 지났는지. 지금과 같은 분도 지난 것으로 본다
function minuteOfDay(now: number) {
    const { hour, minute } = kstParts(new Date(now))
    return hour * 60 + minute
}
export function isPastSlot(hour24: number, minute: number, now: number) {
    return hour24 * 60 + minute <= minuteOfDay(now)
}

// 선택지별로 고를 수 있는지(오늘 이미 지난 시각은 막는다)
export function isMeridiemDisabled(meridiem: Meridiem, now: number) {
    const lastHour = meridiem === 'AM' ? 11 : 23
    return isPastSlot(lastHour, MINUTES[MINUTES.length - 1], now)
}
export function isHourDisabled(
    meridiem: Meridiem,
    hour12: number,
    now: number
) {
    return isPastSlot(
        to24h({ meridiem, hour12 }),
        MINUTES[MINUTES.length - 1],
        now
    )
}
export function isMinuteDisabled(parts: MeetingTimeParts, now: number) {
    return isPastSlot(to24h(parts), parts.minute, now)
}

// 보낼 값이 지금보다 이전(또는 같은 분)인지. 시트를 열어 둔 채 시간이 지나면 참이 될 수 있다
export function isPastMeetingAt(value: string, now: number) {
    const t = parseServerTime(value).getTime()
    return Number.isNaN(t) || t <= now
}

// 처음 보여 줄 값: 지금보다 늦은 가장 가까운 30분 단위(없으면 5분 단위) 오늘 시각. 오늘 남은 칸이 없으면 ''
export function defaultMeetingAt(now: number) {
    const current = minuteOfDay(now)
    for (const step of [30, MINUTE_STEP]) {
        const next = (Math.floor(current / step) + 1) * step
        if (next < 24 * 60) {
            const hour = Math.floor(next / 60)
            return `${kstToday(now)}T${pad(hour)}:${pad(next % 60)}`
        }
    }
    return ''
}

// 값의 날짜가 오늘(한국 시각)이 아니면(시트를 연 채 날짜가 바뀜, 예전 상태가 남음) 오늘 기본값으로 바꾼다.
// 화면은 시·분만 보여 주므로, 그대로 두면 보이지 않는 날짜 때문에 등록이 막힌다(리뷰 R1). 바꿀 필요 없으면 같은 값
export function normalizeMeetingAt(value: string, now: number) {
    if (value && value.slice(0, 10) === kstToday(now)) return value
    return defaultMeetingAt(now)
}

// 오전/오후나 시를 바꿔 지난 시각이 되면 그 시에서 고를 수 있는 가장 이른 분으로 맞춘다(리뷰 R4).
// 그 시에 남은 분이 없으면 그대로 둔다(그 시 자체가 막힌 칸이라 화면이 알려 준다)
export function earliestOpenMinute(
    parts: MeetingTimeParts,
    now: number
): MeetingTimeParts {
    if (!isMinuteDisabled(parts, now)) return parts
    const minute = MINUTES.find(
        m => !isMinuteDisabled({ ...parts, minute: m }, now)
    )
    return minute === undefined ? parts : { ...parts, minute }
}
