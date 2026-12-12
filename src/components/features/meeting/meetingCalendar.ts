import type { MeetingResponse } from '@/apis/meeting'
import { isCancelledMeeting } from '@/apis/meeting'
import { buildIcs, type IcsEvent } from '@/lib/ics'
import { kstParts } from '@/lib/serverTime'
import { parseMeetingTime } from './meetingTime'

// 밥약을 휴대폰 달력에 넣는 파일(.ics)을 만든다(C-UX13).
// 서버는 끝나는 시각을 주지 않아 1시간 30분으로 잡고, 1시간 전에 달력 알림이 울리게 한다.
export const MEETING_DURATION_MINUTES = 90
export const MEETING_ALARM_MINUTES = 60

const KST_OFFSET_HOURS = 9
const DAY_MS = 86_400_000

// 'M월 d일 HH:mm' 은 연도가 없다. 지금과 가장 가까운 해로 본다(12월에 본 '1월 3일'은 다음 해).
export function meetingStart(
    time: string,
    now: Date = new Date()
): Date | null {
    const parts = parseMeetingTime(time)
    if (!parts || parts.hour === undefined || parts.minute === undefined)
        return null
    const at = (year: number) =>
        new Date(
            Date.UTC(
                year,
                parts.month - 1,
                parts.day,
                parts.hour! - KST_OFFSET_HOURS,
                parts.minute!
            )
        )
    if (parts.year !== undefined) return at(parts.year)
    const thisYear = kstParts(now).year
    return [thisYear - 1, thisYear, thisYear + 1]
        .map(at)
        .reduce((best, d) =>
            Math.abs(d.getTime() - now.getTime()) <
            Math.abs(best.getTime() - now.getTime())
                ? d
                : best
        )
}

// 달력에 넣을 수 있는 밥약인지: 확정됐고 아직 안 지났고(끝난 지 하루 안까지) 시각을 읽을 수 있을 때
export function canAddToCalendar(
    meeting: MeetingResponse,
    now: Date = new Date()
): boolean {
    if (isCancelledMeeting(meeting) || meeting.isCompleted) return false
    const start = meetingStart(meeting.time, now)
    return start !== null && start.getTime() > now.getTime() - DAY_MS
}

export function meetingIcsEvent(
    meeting: MeetingResponse,
    options: { now?: Date; origin?: string } = {}
): IcsEvent | null {
    const start = meetingStart(meeting.time, options.now)
    if (!start) return null
    const type = meeting.type ?? 'ANNOUNCEMENT'
    const place = [meeting.restaurant, meeting.location]
        .map(v => v?.trim())
        .filter(Boolean)
        .join(', ')
    const names = meeting.participants.map(p => p.name).filter(Boolean)
    const link = options.origin
        ? `${options.origin}/meeting?type=${type}&id=${meeting.id}`
        : undefined
    const description = [
        names.length ? `함께: ${names.join(', ')}` : '',
        link ? `밥약 보기: ${link}` : ''
    ]
        .filter(Boolean)
        .join('\n')
    return {
        uid: `meeting-${type.toLowerCase()}-${meeting.id}@babmukdang`,
        start,
        end: new Date(start.getTime() + MEETING_DURATION_MINUTES * 60_000),
        summary: meeting.restaurant?.trim()
            ? `밥약: ${meeting.restaurant.trim()}`
            : '밥약',
        location: place || undefined,
        description: description || undefined,
        url: link,
        alarmMinutesBefore: MEETING_ALARM_MINUTES
    }
}

export function meetingIcs(
    meeting: MeetingResponse,
    options: { now?: Date; origin?: string } = {}
): string | null {
    const event = meetingIcsEvent(meeting, options)
    return event ? buildIcs(event, options.now) : null
}

// 파일 이름: 밥약-12월13일.ics 처럼 짧게. 파일 이름에 못 쓰는 글자는 뺀다
export function meetingIcsFileName(meeting: MeetingResponse): string {
    const parts = parseMeetingTime(meeting.time)
    const date = parts ? `-${parts.month}월${parts.day}일` : ''
    return `밥약${date}.ics`
}
