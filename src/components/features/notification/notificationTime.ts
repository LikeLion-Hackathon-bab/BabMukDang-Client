import { kstParts, parseServerTime } from '@/lib/serverTime'

// Spring 은 created_at 을 오프셋 없는 KST LocalDateTime 으로 준다(예: 2026-11-29T02:05:35.65).
// 해석은 공용 헬퍼(@/lib/serverTime, 계약 time-format.md) 하나로 한다. 기존 이름은 호환용으로 남긴다.
export const parseServerKst = parseServerTime

// "방금 전 / N분 전 / N시간 전 / M월 D일"(KST 날짜)
export function formatNotificationTime(createdAt: string, now = new Date()) {
    const at = parseServerTime(createdAt)
    if (Number.isNaN(at.getTime())) return ''
    const diffMin = Math.floor((now.getTime() - at.getTime()) / 60000)
    if (diffMin < 1) return '방금 전'
    if (diffMin < 60) return `${diffMin}분 전`
    if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)}시간 전`
    const { month, day } = kstParts(at)
    return `${month}월 ${day}일`
}
