// 초대방 시간 고르기에서 이미 지난 칸을 막는다(F62).
// 확정 날짜가 오늘(한국 날짜)이면 시작 시각이 지금보다 늦은 칸만 고를 수 있다.
// 지금이 13:00:00 이면 13:00 칸도 지난 것으로 본다(시작하자마자 지난 약속이 된다).
// Socket(time/services/past-time.ts)도 같은 규칙으로 거절한다.
// 한국은 서머타임이 없어 +9시간으로 계산한다.
const KST_OFFSET_MS = 9 * 60 * 60 * 1000

// 'YY. MM. DD' 또는 'YYYY-MM-DD' → 'YYYY-MM-DD'. 모르면 ''
export function toRoomDateKey(value?: string | null): string {
    const s = (value ?? '').trim()
    let m = /^(\d{2})\.\s*(\d{2})\.\s*(\d{2})\.?$/.exec(s)
    if (m) return `20${m[1]}-${m[2]}-${m[3]}`
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
    return m ? s : ''
}

// 이 값(하루 시작부터 분) 이하에서 시작하는 칸은 지난 칸이다.
// 막을 것이 없으면 -Infinity(내일 이후, 날짜 모름), 전부 지났으면 Infinity(어제 이전).
export function pastCutoffMinutes(
    date: string | null | undefined,
    nowMs: number
): number {
    const key = toRoomDateKey(date)
    if (!key) return Number.NEGATIVE_INFINITY
    const kst = new Date(nowMs + KST_OFFSET_MS)
    const today = kst.toISOString().slice(0, 10)
    if (key > today) return Number.NEGATIVE_INFINITY
    if (key < today) return Number.POSITIVE_INFINITY
    return (
        kst.getUTCHours() * 60 +
        kst.getUTCMinutes() +
        kst.getUTCSeconds() / 60 +
        kst.getUTCMilliseconds() / 60000
    )
}

// 칸마다 지난 칸인지. startHour 부터 slotsPerHour 칸씩
export function pastSlots(
    totalSlots: number,
    startHour: number,
    slotsPerHour: number,
    cutoff: number
): boolean[] {
    const minutesPerSlot = 60 / slotsPerHour
    return Array.from(
        { length: totalSlots },
        (_, i) => startHour * 60 + i * minutesPerSlot <= cutoff
    )
}

// 다음에 칸이 지나는 시각까지 남은 ms(오늘일 때만 의미가 있다). 정각·30분 경계 바로 뒤
export function msUntilNextSlot(nowMs: number, slotMinutes = 30): number {
    const slotMs = slotMinutes * 60 * 1000
    return slotMs - ((nowMs + KST_OFFSET_MS) % slotMs)
}
