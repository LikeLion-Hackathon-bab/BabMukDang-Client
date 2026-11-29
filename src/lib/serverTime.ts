// 시간 형식: Spring(그리고 Spring 값을 그대로 넘기는 Socket)의 오프셋 없는
// 날짜·시각 문자열은 항상 Asia/Seoul 벽시계다. new Date(s)에 바로 넣으면 브라우저 시간대로 읽혀
// UTC 브라우저에서 9시간 어긋난다('-9시간 전'). 서버 시각은 모두 이 파일의 함수로 읽고 찍는다.
export const SERVER_TIME_ZONE = 'Asia/Seoul'

const HAS_OFFSET = /([zZ]|[+-]\d{2}:?\d{2})$/
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

// 오프셋이 붙어 있으면 그 오프셋을, 없으면 +09:00(KST)을 따른다. 날짜만 있으면 KST 자정.
export function parseServerTime(value: string): Date {
    const s = value.trim()
    if (HAS_OFFSET.test(s)) return new Date(s)
    if (DATE_ONLY.test(s)) return new Date(`${s}T00:00:00+09:00`)
    return new Date(`${s}+09:00`)
}

export type KstParts = {
    year: number
    month: number
    day: number
    hour: number
    minute: number
}

const partsFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: SERVER_TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hourCycle: 'h23'
})

// 브라우저 시간대와 상관없이 한국 시각의 연·월·일·시(0–23)·분
export function kstParts(date: Date): KstParts {
    const get = (type: Intl.DateTimeFormatPartTypes) =>
        Number(
            partsFormatter.formatToParts(date).find(p => p.type === type)?.value
        )
    return {
        year: get('year'),
        month: get('month'),
        day: get('day'),
        hour: get('hour') % 24,
        minute: get('minute')
    }
}

// 앱 안 시각 표기는 '오전/오후 h:mm'(분은 두 자리) 하나로 맞춘다. 0시는 '오전 12', 12시는 '오후 12'.
export function formatClock(hour: number, minute: number): string {
    const ampm = hour >= 12 ? '오후' : '오전'
    const h12 = hour % 12 === 0 ? 12 : hour % 12
    return `${ampm} ${h12}:${String(minute).padStart(2, '0')}`
}

// 서버 시각 문자열 → 'M월 D일 오전/오후 h:mm'(한국 시각, 시안 표기 '오후 2:30').
// 정각도 '오후 1:00', 자정은 '오전 12:05', 정오는 '오후 12:00'.
export function formatServerMeetingTime(value: string): string {
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return value
    const { month, day, hour, minute } = kstParts(date)
    return `${month}월 ${day}일 ${formatClock(hour, minute)}`
}

// 서버 시각 문자열 → 'YYYY년 M월 D일 오전/오후 h:mm'(한국 시각). 상대 시각 옆 title·화면낭독기용 전체 시각.
export function formatServerDateTime(value: string): string {
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return ''
    const { year, month, day, hour, minute } = kstParts(date)
    return `${year}년 ${month}월 ${day}일 ${formatClock(hour, minute)}`
}

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

// 글·댓글·알림의 작성 시각(상대 시각). 앱 전체가 이 규칙 하나를 쓴다.
//   1분 미만 '방금 전' → 1시간 미만 'N분 전' → 24시간 미만 'N시간 전' → 7일 미만 'N일 전'
//   → 그 뒤는 날짜 'M월 D일', 올해가 아니면 'YYYY년 M월 D일'(한국 날짜 기준).
// '0시간 전'이 나오지 않게 분 단위를 먼저 본다. 서버 시계가 조금 앞서 미래 값이 와도 '방금 전'.
// 'N주 전·N달 전'은 쓰지 않는다. 일주일이 지나면 정확한 날짜가 더 쓸모 있다.
export function formatRelativeTime(value: string, now = new Date()): string {
    const at = parseServerTime(value)
    if (Number.isNaN(at.getTime())) return ''
    const diff = now.getTime() - at.getTime()
    if (diff < MINUTE) return '방금 전'
    if (diff < HOUR) return `${Math.floor(diff / MINUTE)}분 전`
    if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`
    if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}일 전`
    const { year, month, day } = kstParts(at)
    if (year !== kstParts(now).year) return `${year}년 ${month}월 ${day}일`
    return `${month}월 ${day}일`
}
