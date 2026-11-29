// 계약 qa-cloud/contracts/time-format.md: Spring(그리고 Spring 값을 그대로 넘기는 Socket)의 오프셋 없는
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

// 서버 시각 문자열 → 'M월 D일 오전/오후 h:mm'(한국 시각, 시안 표기 '오후 2:30').
// 정각도 '오후 1:00', 자정은 '오전 12:05', 정오는 '오후 12:00'.
export function formatServerMeetingTime(value: string): string {
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return value
    const { month, day, hour, minute } = kstParts(date)
    const ampm = hour >= 12 ? '오후' : '오전'
    const h12 = hour % 12 === 0 ? 12 : hour % 12
    return `${month}월 ${day}일 ${ampm} ${h12}:${String(minute).padStart(2, '0')}`
}
