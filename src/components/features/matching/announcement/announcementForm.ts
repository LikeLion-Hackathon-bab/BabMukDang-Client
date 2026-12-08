import type { Post } from '@/apis/dto'
import { ANNOUNCEMENT_MESSAGE_MAX } from './announcementRules'
import { isPastMeetingAt, isTooSoonMeetingAt } from './announcementMeetingTime'

// 등록 전에 알 수 있는 문제(14번 A1). 빈 문자열이면 통과.
// 시트를 연 채 시간이 흘러 만날 시간이 40분 안으로 들어오면 다시 고르게 한다(모집은 만나기 30분 전에 끝난다, N-B2).
export function announcementFormProblem(data: Post, now = Date.now()): string {
    const message = data.message?.trim() ?? ''
    if (!message) return '친구들에게 전할 메시지를 적어 주세요.'
    if (message.length > ANNOUNCEMENT_MESSAGE_MAX)
        return `메시지는 ${ANNOUNCEMENT_MESSAGE_MAX}자까지 쓸 수 있어요.`
    if (!data.meetingAt) return '만날 시간을 골라 주세요.'
    if (isPastMeetingAt(data.meetingAt, now))
        return '이미 지난 시간이에요. 다시 골라 주세요.'
    if (isTooSoonMeetingAt(data.meetingAt, now))
        return '만날 시간은 지금부터 40분 뒤부터 고를 수 있어요.'
    if (!data.location.trim()) return '만날 장소를 정해 주세요.'
    if (!(data.targetCount > 0)) return '모집 인원을 정해 주세요.'
    return ''
}
