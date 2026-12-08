export const mealTimeMap = {
    아침: '09:00:00',
    아점: '11:00:00',
    점심: '12:00:00',
    점저: '16:00:00',
    저녁: '18:00:00',
    야식: '20:00:00'
}

export const mealTimeTextArr = ['아침', '아점', '점심', '점저', '저녁', '야식']
export type MealTime = keyof typeof mealTimeMap
export type MealTimeText = (typeof mealTimeMap)[MealTime]

export const mealTimeMapReverse: Record<MealTimeText, MealTime> =
    Object.fromEntries(
        Object.entries(mealTimeMap).map(([key, value]) => [
            value,
            key as MealTime
        ])
    )

// Spring 은 mealTime(LocalTime)을 '12:00:00' 문자열로 준다(contracts/time-format.md).
// 예전 타입처럼 { hour, minute } 객체가 와도 받아 업로드 화면 선택지 라벨(아침~야식)로 바꾼다.
// 선택지에 없는 시각이면 null 이라 칩을 숨긴다(빈 칩을 그리지 않는다).
export const toMealTimeLabel = (value: unknown): MealTime | null => {
    let hour: number
    let minute: number
    if (typeof value === 'string') {
        const m = value.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/)
        if (!m) return null
        hour = Number(m[1])
        minute = Number(m[2])
    } else if (value && typeof value === 'object') {
        const v = value as { hour?: unknown; minute?: unknown }
        hour = Number(v.hour)
        minute = Number(v.minute ?? 0)
    } else {
        return null
    }
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null
    const key =
        `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00` as MealTimeText
    return mealTimeMapReverse[key] ?? null
}

// 게시물 머리의 태그 칩(시안 1060:14145): 2명까지는 그대로, 넘으면 ["최강", "김성휘 외 3인"] 두 칩으로 줄인다.
// total 은 태그된 전체 인원(이름을 못 받은 사람 포함). "외 N인"은 이 수로 센다.
export const summarizeTags = (
    names: string[],
    total: number = names.length
): string[] => {
    if (names.length === 0) return []
    if (total <= 2 && names.length === total) return names
    if (names.length === 1) return [`${names[0]} 외 ${total - 1}인`]
    if (total <= 2) return names
    return [names[0], `${names[1]} 외 ${total - 2}인`]
}

// 끼니별 시간 범위(한국 시각, 하루 0시부터 분, 시작 포함·끝 제외). 0~5시는 전날 야식으로 본다(24시 넘겨 센다).
export const MEAL_TIME_RANGES: readonly {
    label: MealTime
    from: number
    to: number
}[] = [
    { label: '아침', from: 5 * 60, to: 10 * 60 },
    { label: '아점', from: 10 * 60, to: 11 * 60 + 30 },
    { label: '점심', from: 11 * 60 + 30, to: 15 * 60 },
    { label: '점저', from: 15 * 60, to: 17 * 60 },
    { label: '저녁', from: 17 * 60, to: 21 * 60 },
    { label: '야식', from: 21 * 60, to: 29 * 60 }
]

// 시·분 → 끼니. 읽을 수 없는 값이면 null
export const mealTimeOf = (hour: number, minute = 0): MealTime | null => {
    if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null
    const m = hour * 60 + minute
    const t = m < 5 * 60 ? m + 24 * 60 : m
    return MEAL_TIME_RANGES.find(r => t >= r.from && t < r.to)?.label ?? null
}

// 지금 한국 시각의 끼니. 기기 시간대가 달라도 한국 시각으로 센다
export const mealTimeNow = (now: Date = new Date()): MealTime => {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
    }).formatToParts(now)
    const num = (type: string) =>
        Number(parts.find(p => p.type === type)?.value)
    return mealTimeOf(num('hour'), num('minute')) ?? '점심'
}
