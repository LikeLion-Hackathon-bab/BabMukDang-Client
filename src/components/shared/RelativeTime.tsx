import {
    formatRelativeTime,
    formatServerDateTime,
    parseServerTime
} from '@/lib/serverTime'

// 작성 시각을 '3분 전'처럼 보여 주고, 정확한 시각('2026년 11월 30일 오전 6:08')은
// title(마우스)과 화면낭독기용 숨은 글자로 준다. 글·댓글·알림이 같이 쓴다.
export function RelativeTime({
    value,
    className
}: {
    value: string
    className?: string
}) {
    const date = parseServerTime(value)
    if (Number.isNaN(date.getTime())) return null
    const full = formatServerDateTime(value)
    return (
        <time
            dateTime={date.toISOString()}
            title={full}
            className={className}>
            {formatRelativeTime(value)}
            <span className="sr-only"> ({full})</span>
        </time>
    )
}
