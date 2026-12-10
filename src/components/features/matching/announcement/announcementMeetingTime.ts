import { formatClock, kstParts, parseServerTime } from '@/lib/serverTime'

// 공고 추가 시트의 '시간' 입력(피그마 1614:15163: 오전/오후 · 시 · 분 한 줄) + 오늘/내일 고르기(N-B3).
// 모집은 올린 뒤 2시간까지, 만나기 30분 전에는 끝난다(N-B2, Spring RecruitWindow). 그래서 만날 시간은
// 지금부터 40분 뒤(모집 10분 + 마감 30분)부터, 내일까지 고를 수 있다.
// 서버에 보내는 값은 예전 datetime-local과 같은 'YYYY-MM-DDTHH:mm'(KST 벽시계, 오프셋 없음)이다.

// 만날 시간이 이보다 가까우면 모집할 시간이 없다
export const MEETING_LEAD_MINUTES = 40
// 만나기 이만큼 전에 모집이 끝난다
export const CLOSE_BEFORE_MEETING_MINUTES = 30
const MAX_RECRUIT_MINUTES = 120

// 0 = 오늘, 1 = 내일(한국 날짜)
export type MeetingDay = 0 | 1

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

// 오늘(한국 시각) 날짜 'YYYY-MM-DD'. day=1 이면 내일
export function kstToday(now: number, day: MeetingDay = 0) {
    const { year, month, day: d } = kstParts(new Date(now))
    if (day === 0) return `${year}-${pad(month)}-${pad(d)}`
    // 한국 날짜에 하루를 더해 날짜만 읽는다(UTC 날짜 계산이라 브라우저 시간대와 상관없다)
    const next = new Date(Date.UTC(year, month - 1, d + 1))
    return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`
}

export function toMeetingAt(
    parts: MeetingTimeParts,
    now: number,
    day: MeetingDay = 0
) {
    return `${kstToday(now, day)}T${pad(to24h(parts))}:${pad(parts.minute)}`
}

// 값의 날짜가 오늘(0)인지 내일(1)인지. 둘 다 아니면 null
export function meetingDayOf(value: string, now: number): MeetingDay | null {
    const date = value.slice(0, 10)
    if (date === kstToday(now, 0)) return 0
    if (date === kstToday(now, 1)) return 1
    return null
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

// 오늘 0시부터 센 지금 분
function minuteOfDay(now: number) {
    const { hour, minute } = kstParts(new Date(now))
    return hour * 60 + minute
}
// 고를 수 있는 칸의 기준 분. 지금이 분 중간(초가 있음)이면 다음 분으로 올린다.
// 버리면 11:50:30 에 12:30 칸이 열리는데, 보낼 때는 초까지 보는 isTooSoonMeetingAt·서버가 40분이 안 된다고 막는다.
// 여기에 1분을 더 둔다. 시간 칸은 30초마다 다시 그리고(useNow) 요청이 서버에 닿는 데도 시간이 걸려,
// 딱 40분인 칸은 누르는 순간·서버에서 40분이 안 될 수 있다.
const SLOT_MARGIN_MINUTES = 1
function leadBaseMinute(now: number) {
    return minuteOfDay(now) + (now % 60_000 > 0 ? 1 : 0) + SLOT_MARGIN_MINUTES
}
// day의 h:m을 고를 수 없는지: 지금부터 40분이 안 남았으면 막는다(모집할 시간이 없다)
export function isPastSlot(
    hour24: number,
    minute: number,
    now: number,
    day: MeetingDay = 0
) {
    return (
        day * 24 * 60 + hour24 * 60 + minute <
        leadBaseMinute(now) + MEETING_LEAD_MINUTES
    )
}

// 선택지별로 고를 수 있는지
export function isMeridiemDisabled(
    meridiem: Meridiem,
    now: number,
    day: MeetingDay = 0
) {
    const lastHour = meridiem === 'AM' ? 11 : 23
    return isPastSlot(lastHour, MINUTES[MINUTES.length - 1], now, day)
}
export function isHourDisabled(
    meridiem: Meridiem,
    hour12: number,
    now: number,
    day: MeetingDay = 0
) {
    return isPastSlot(
        to24h({ meridiem, hour12 }),
        MINUTES[MINUTES.length - 1],
        now,
        day
    )
}
export function isMinuteDisabled(
    parts: MeetingTimeParts,
    now: number,
    day: MeetingDay = 0
) {
    return isPastSlot(to24h(parts), parts.minute, now, day)
}
// 오늘 고를 수 있는 칸이 하나라도 있는지(없으면 오늘 버튼을 막는다)
export function isDayDisabled(day: MeetingDay, now: number) {
    return isPastSlot(23, MINUTES[MINUTES.length - 1], now, day)
}

// 보낼 값이 지금보다 이전(또는 같은 분)인지. 시트를 열어 둔 채 시간이 지나면 참이 될 수 있다
export function isPastMeetingAt(value: string, now: number) {
    const t = parseServerTime(value).getTime()
    return Number.isNaN(t) || t <= now
}

// 만날 시간이 지금부터 40분이 안 남았는지(시트를 열어 둔 채 시간이 흐름). 서버도 같은 기준으로 400
export function isTooSoonMeetingAt(value: string, now: number) {
    const t = parseServerTime(value).getTime()
    return Number.isNaN(t) || t < now + MEETING_LEAD_MINUTES * 60 * 1000
}

// 모집이 끝나는 시각(ms): min(지금+2시간, 만날 시간-30분). Spring RecruitWindow.deadline 과 같다
export function recruitDeadline(meetingAt: string, now: number) {
    const t = parseServerTime(meetingAt).getTime()
    if (Number.isNaN(t)) return null
    return Math.min(
        now + MAX_RECRUIT_MINUTES * 60 * 1000,
        t - CLOSE_BEFORE_MEETING_MINUTES * 60 * 1000
    )
}

// 처음 보여 줄 값: 지금부터 40분 뒤 이후 가장 가까운 30분 단위(오늘에 없으면 내일). 오늘 23:20이면 내일 00:00
export function defaultMeetingAt(now: number) {
    const earliest = leadBaseMinute(now) + MEETING_LEAD_MINUTES
    const next = Math.ceil(earliest / 30) * 30
    const day: MeetingDay = next >= 24 * 60 ? 1 : 0
    const inDay = next - day * 24 * 60
    return `${kstToday(now, day)}T${pad(Math.floor(inDay / 60))}:${pad(inDay % 60)}`
}

// 값의 날짜가 오늘·내일이 아니면(시트를 연 채 날짜가 바뀜, 예전 상태가 남음) 기본값으로 바꾼다.
// 보이지 않는 날짜 때문에 등록이 막히지 않게 한다(리뷰 R1). 바꿀 필요 없으면 같은 값
export function normalizeMeetingAt(value: string, now: number) {
    if (value && meetingDayOf(value, now) !== null) return value
    return defaultMeetingAt(now)
}

// 오전/오후나 시를 바꿔 지난 시각이 되면 그 시에서 고를 수 있는 가장 이른 분으로 맞춘다(리뷰 R4).
// 그 시에 남은 분이 없으면 그대로 둔다(그 시 자체가 막힌 칸이라 화면이 알려 준다)
export function earliestOpenMinute(
    parts: MeetingTimeParts,
    now: number,
    day: MeetingDay = 0
): MeetingTimeParts {
    if (!isMinuteDisabled(parts, now, day)) return parts
    const minute = MINUTES.find(
        m => !isMinuteDisabled({ ...parts, minute: m }, now, day)
    )
    return minute === undefined ? parts : { ...parts, minute }
}

// 오늘/내일을 바꿨는데 그 날 그 시각을 고를 수 없으면 그 날 고를 수 있는 가장 이른 시각으로
export function earliestOpenSlot(
    parts: MeetingTimeParts,
    now: number,
    day: MeetingDay
): MeetingTimeParts {
    if (!isMinuteDisabled(parts, now, day)) return parts
    for (let hour = 0; hour < 24; hour++)
        for (const minute of MINUTES) {
            const slot: MeetingTimeParts = {
                meridiem: hour >= 12 ? 'PM' : 'AM',
                hour12: hour % 12 === 0 ? 12 : hour % 12,
                minute
            }
            if (!isMinuteDisabled(slot, now, day)) return slot
        }
    return parts
}

// 모집 마감 안내: '모집은 오후 1:30에 끝나요(만나기 30분 전)'. 2시간이 먼저 오면 괄호를 붙이지 않는다
export function recruitDeadlineCopy(meetingAt: string, now: number) {
    const deadline = recruitDeadline(meetingAt, now)
    if (deadline === null || deadline <= now) return ''
    const { hour, minute } = kstParts(new Date(deadline))
    const byMeeting =
        deadline ===
        parseServerTime(meetingAt).getTime() -
            CLOSE_BEFORE_MEETING_MINUTES * 60 * 1000
    return `모집은 ${formatClock(hour, minute)}에 끝나요${byMeeting ? `(만나기 ${CLOSE_BEFORE_MEETING_MINUTES}분 전)` : ''}`
}
