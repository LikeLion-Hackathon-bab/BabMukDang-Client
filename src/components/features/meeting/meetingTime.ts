import { kstParts, parseServerTime } from '@/lib/serverTime'
import type { MeetingResponse } from '@/apis/meeting'

export type MeetingTimeParts = {
    // 'M월 d일 HH:mm' 은 연도가 없어 undefined
    year?: number
    month: number
    day: number
    // 시각이 없는 값('M월 d일')이면 undefined
    hour?: number
    minute?: number
}

const KOREAN_TIME = /^\s*(\d{1,2})월\s*(\d{1,2})일(?:\s*(\d{1,2}):(\d{2}))?/
const ISO_DATE = /^\s*\d{4}-\d{2}-\d{2}/

// 밥약 time 읽기. 실제 서버 값은 한국 시각 문자열 'M월 d일 HH:mm'(contracts/invitation-result.md §3,
// Spring MeetingService)이라 이미 KST 벽시계 → 변환 없이 쓴다. 아니면 ISO(LocalDateTime, KST 벽시계,
// contracts/time-format.md)로 읽는다. 둘 다 아니면 null.
export function parseMeetingTime(value: string): MeetingTimeParts | null {
    const k = KOREAN_TIME.exec(value)
    if (k) {
        return {
            month: Number(k[1]),
            day: Number(k[2]),
            hour: k[3] === undefined ? undefined : Number(k[3]),
            minute: k[4] === undefined ? undefined : Number(k[4])
        }
    }
    if (!ISO_DATE.test(value)) return null
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return null
    return kstParts(date)
}

// 내 밥약 카드의 날짜 칸(시안 1881:12892): 위 '8월 27일', 아래 '오후 2:30'.
// '12월 1일 13:00' → '12월 1일'. 읽을 수 없으면 원문 그대로
export function formatMeetingDate(value: string): string {
    const parts = parseMeetingTime(value)
    if (!parts) return value
    return `${parts.month}월 ${parts.day}일`
}

// '12월 1일 13:00' → '오후 1:00', '8월 27일 14:30' → '오후 2:30', 00:05 → '오전 12:05', 12:00 → '오후 12:00'.
// 시각을 읽을 수 없으면 빈 문자열(날짜 칸에 원문이 두 번 찍히지 않게)
export function formatMeetingClock(value: string): string {
    const parts = parseMeetingTime(value)
    if (!parts || parts.hour === undefined || parts.minute === undefined)
        return ''
    const ampm = parts.hour >= 12 ? '오후' : '오전'
    const h12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12
    return `${ampm} ${h12}:${String(parts.minute).padStart(2, '0')}`
}

// 헤더의 '곧 다가오는 약속'(F67). 서버 목록은 만남 시각 내림차순(contracts/invitation-result.md §3)이라
// 가장 가까운 예정 약속은 마지막 미완료 항목이다. 'M월 d일' 은 연도가 없어 클라이언트 정렬은
// 연말→연초에 틀리므로 서버 순서를 따른다. (tsconfig lib ES2020: findLast 없음)
export function upcomingMeeting<T extends Pick<MeetingResponse, 'isCompleted'>>(
    meetings: readonly T[]
): T | undefined {
    for (let i = meetings.length - 1; i >= 0; i -= 1) {
        if (!meetings[i].isCompleted) return meetings[i]
    }
    return undefined
}

// 서버 마감 시각(2026-11-30T13:00:00+09:00, 한국 시각)을 '11월 30일 오후 1:00'으로. 숫자만 읽어 기기 시간대와 상관없다.
export function formatAttendanceDeadline(iso?: string): string {
    const m = iso?.match(/^\d{4}-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
    if (!m) return ''
    const [, month, day, hh, mm] = m
    const hour = Number(hh)
    const half = hour < 12 ? '오전' : '오후'
    const h12 = hour % 12 === 0 ? 12 : hour % 12
    return `${Number(month)}월 ${Number(day)}일 ${half} ${h12}:${mm}`
}
