// 달력 파일(.ics, RFC 5545) 만들기. 휴대폰·PC 달력 앱이 읽는 일정 한 개짜리 파일이다.
// 라이브러리 없이 필요한 만큼만 쓴다: 글자 이스케이프(§3.3.11), 75바이트 줄 접기(§3.1), UTC 시각(§3.3.5).
// 한국 시각은 서머타임이 없어 UTC(Z)로 바꿔 적는다. 그러면 VTIMEZONE 블록이 필요 없다.

export type IcsEvent = {
    /** 같은 약속이면 늘 같은 값. 달력 앱이 다시 넣을 때 겹치지 않고 고쳐 쓴다 */
    uid: string
    start: Date
    end: Date
    summary: string
    location?: string
    description?: string
    url?: string
    /** 몇 분 전에 알릴지. 없으면 알림 없음 */
    alarmMinutesBefore?: number
}

// TEXT 에 쓸 수 없는 제어 문자(탭·줄바꿈 말고). RFC 5545 §3.3.11 TEXT 는 CONTROL 을 받지 않는다
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g

// TEXT 값 이스케이프: 제어 문자를 지우고 \ ; , 와 줄바꿈
export function escapeIcsText(value: string): string {
    return value
        .replace(CONTROL, '')
        .replace(/\\/g, '\\\\')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,')
        .replace(/\r\n|\r|\n/g, '\\n')
}

const encoder = new TextEncoder()

// 한 줄이 75바이트(UTF-8)를 넘으면 CRLF + 공백으로 잇는다. 한글(3바이트)이 반으로 잘리지 않게 글자 단위로 끊는다.
export function foldIcsLine(line: string): string {
    const out: string[] = []
    let current = ''
    let bytes = 0
    for (const ch of line) {
        const size = encoder.encode(ch).length
        // 첫 줄은 75바이트, 이어진 줄은 앞 공백 1바이트를 빼고 74바이트
        const limit = out.length === 0 ? 75 : 74
        if (bytes + size > limit) {
            out.push(current)
            current = ''
            bytes = 0
        }
        current += ch
        bytes += size
    }
    out.push(current)
    return out.join('\r\n ')
}

const pad = (n: number) => String(n).padStart(2, '0')

// Date → 20261213T031500Z
export function formatIcsUtc(date: Date): string {
    return (
        `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
        `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
    )
}

export function buildIcs(event: IcsEvent, now: Date = new Date()): string {
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//babmukdang//meeting//KO',
        'CALSCALE:GREGORIAN',
        'METHOD:PUBLISH',
        'BEGIN:VEVENT',
        `UID:${event.uid}`,
        `DTSTAMP:${formatIcsUtc(now)}`,
        `DTSTART:${formatIcsUtc(event.start)}`,
        `DTEND:${formatIcsUtc(event.end)}`,
        `SUMMARY:${escapeIcsText(event.summary)}`
    ]
    if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`)
    if (event.description)
        lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`)
    // URL 은 TEXT 가 아니라 URI 값이라 이스케이프하지 않는다
    if (event.url) lines.push(`URL:${event.url}`)
    if (event.alarmMinutesBefore !== undefined) {
        lines.push(
            'BEGIN:VALARM',
            'ACTION:DISPLAY',
            `DESCRIPTION:${escapeIcsText(event.summary)}`,
            `TRIGGER:-PT${Math.max(0, Math.round(event.alarmMinutesBefore))}M`,
            'END:VALARM'
        )
    }
    lines.push('END:VEVENT', 'END:VCALENDAR')
    // 줄 끝은 CRLF, 파일 끝도 CRLF
    return lines.map(foldIcsLine).join('\r\n') + '\r\n'
}
