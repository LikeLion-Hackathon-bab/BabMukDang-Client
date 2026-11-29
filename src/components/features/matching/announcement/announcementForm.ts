import type { Post } from '@/apis/dto'
import { ANNOUNCEMENT_MESSAGE_MAX } from './announcementRules'
import { defaultMeetingAt, isPastMeetingAt } from './announcementMeetingTime'

// 등록 전에 알 수 있는 문제(14번 A1). 빈 문자열이면 통과.
// 시간은 오늘 기준으로만 고르므로, 시트를 연 채 그 시각이 지나면 다시 고르게 한다.
// 오늘 고를 칸이 하나도 없으면(23:55 이후) 고르라고 하지 않고 이유를 알린다(리뷰 R3).
export function announcementFormProblem(data: Post, now = Date.now()): string {
    const message = data.message?.trim() ?? ''
    if (!message) return '친구들에게 전할 메시지를 적어 주세요.'
    if (message.length > ANNOUNCEMENT_MESSAGE_MAX)
        return `메시지는 ${ANNOUNCEMENT_MESSAGE_MAX}자까지 쓸 수 있어요.`
    const noSlotLeft = defaultMeetingAt(now) === ''
    if (!data.meetingAt || isPastMeetingAt(data.meetingAt, now)) {
        if (noSlotLeft) return '오늘은 더 고를 수 있는 시간이 없어요.'
        return data.meetingAt
            ? '이미 지난 시간이에요. 다시 골라 주세요.'
            : '만날 시간을 골라 주세요.'
    }
    if (!data.location.trim()) return '만날 장소를 정해 주세요.'
    if (!(data.targetCount > 0)) return '모집 인원을 정해 주세요.'
    return ''
}
