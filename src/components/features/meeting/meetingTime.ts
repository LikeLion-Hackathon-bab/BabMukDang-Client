import { kstParts, parseServerTime } from '@/lib/serverTime'

// 내 밥약 카드의 날짜 칸(시안 1881:12892): 위 '8월 27일', 아래 '오후 2:30'.
// 서버 time 은 오프셋 없는 KST 벽시계(contracts/time-format.md)라 serverTime 으로 읽는다.
function parse(value: string) {
    const date = parseServerTime(value)
    return Number.isNaN(date.getTime()) ? null : kstParts(date)
}

// '2027-08-27T14:30' → '8월 27일'. 읽을 수 없으면 원문 그대로
export function formatMeetingDate(value: string): string {
    const parts = parse(value)
    if (!parts) return value
    return `${parts.month}월 ${parts.day}일`
}

// '2027-08-27T14:30' → '오후 2:30', 13:00 → '오후 1:00', 00:05 → '오전 12:05', 12:00 → '오후 12:00'.
// 읽을 수 없으면 빈 문자열(날짜 칸에 원문이 두 번 찍히지 않게)
export function formatMeetingClock(value: string): string {
    const parts = parse(value)
    if (!parts) return ''
    const ampm = parts.hour >= 12 ? '오후' : '오전'
    const h12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12
    return `${ampm} ${h12}:${String(parts.minute).padStart(2, '0')}`
}
