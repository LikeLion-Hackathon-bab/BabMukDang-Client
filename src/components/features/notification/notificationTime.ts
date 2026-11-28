// "방금 전 / N분 전 / N시간 전 / M월 D일" 표기. createdAt 은 Spring LocalDateTime(KST, 오프셋 없음).
export function formatNotificationTime(createdAt: string, now = new Date()) {
    const at = new Date(createdAt)
    if (Number.isNaN(at.getTime())) return ''
    const diffMin = Math.floor((now.getTime() - at.getTime()) / 60000)
    if (diffMin < 1) return '방금 전'
    if (diffMin < 60) return `${diffMin}분 전`
    if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)}시간 전`
    return `${at.getMonth() + 1}월 ${at.getDate()}일`
}
