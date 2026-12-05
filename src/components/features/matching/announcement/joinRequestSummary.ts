import type { JoinRequest } from '@/apis/dto'

// 승인제 신청자 한 줄 소개(N-B7): '밥약 3번 · 학식 좋아해요'. 첫 밥약이면 그렇게 알린다.
// 옛 서버(값 없음)에서는 빈 문자열이라 이름만 보인다.
export function joinRequestSummary(r: JoinRequest): string {
    const parts: string[] = []
    if (r.meetingCount !== undefined)
        parts.push(r.meetingCount > 0 ? `밥약 ${r.meetingCount}번` : '첫 밥약')
    const bio = r.bio?.trim()
    if (bio) parts.push(bio)
    return parts.join(' · ')
}
