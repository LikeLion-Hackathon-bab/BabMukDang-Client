// Spring 은 created_at 을 오프셋 없는 KST LocalDateTime 으로 준다(예: 2026-11-29T02:05:35.65).
// 브라우저 시간대와 무관하게 KST 로 해석한다. 이미 오프셋/Z 가 붙어 있으면 그대로 쓴다.
export function parseServerKst(value: string) {
    const hasOffset = /([zZ]|[+-]\d{2}:?\d{2})$/.test(value)
    return new Date(hasOffset ? value : `${value}+09:00`)
}

// "방금 전 / N분 전 / N시간 전 / M월 D일"(KST 날짜)
export function formatNotificationTime(createdAt: string, now = new Date()) {
    const at = parseServerKst(createdAt)
    if (Number.isNaN(at.getTime())) return ''
    const diffMin = Math.floor((now.getTime() - at.getTime()) / 60000)
    if (diffMin < 1) return '방금 전'
    if (diffMin < 60) return `${diffMin}분 전`
    if (diffMin < 60 * 24) return `${Math.floor(diffMin / 60)}시간 전`
    const kst = new Date(at.getTime() + 9 * 3600000)
    return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`
}
