// 알림 설정 화면에서 쓰는 순수 함수. 시각은 모두 KST.

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/

/** "HH:mm" 형식인지. <input type="time">은 브라우저에 따라 초를 붙이므로 앞 5자리만 본다. */
export function normalizeTime(value: string): string | null {
    const v = value.slice(0, 5)
    return HHMM.test(v) ? v : null
}

/** "22:00" → "오후 10:00", "08:30" → "오전 8:30" */
export function timeLabel(hhmm: string): string {
    const [h, m] = hhmm.split(':').map(Number)
    if (Number.isNaN(h) || Number.isNaN(m)) return hhmm
    const ampm = h < 12 ? '오전' : '오후'
    const h12 = h % 12 === 0 ? 12 : h % 12
    return `${ampm} ${h12}:${String(m).padStart(2, '0')}`
}

/** 시작이 끝보다 늦으면 다음 날까지 이어진다는 걸 같이 보여 준다. */
export function quietRangeLabel(start: string, end: string): string {
    const nextDay = start > end ? '다음 날 ' : ''
    return `${timeLabel(start)}부터 ${nextDay}${timeLabel(end)}까지`
}

/**
 * 광고성 알림 동의·철회 처리 결과 안내(정보통신망법 제50조).
 * 보낸 곳, 처리한 날짜, 결과를 함께 알려야 한다. 스위치를 바꾼 직후에 쓴다(끄면 켜 두었던 것이라 철회).
 * changedAt: "2026-11-29T21:30:00" 같은 KST 시각. 없으면 오늘로 쓰지 않고 날짜를 빼고 안내한다.
 */
export function marketingNotice(agreed: boolean, changedAt: string | null) {
    const result = agreed ? '동의했어요' : '철회했어요'
    const date = kstDateLabel(changedAt)
    return `밥먹댕 광고성 알림 수신을 ${date ? `${date} ` : ''}${result}.`
}

/**
 * 스위치 아래 지금 상태 한 줄. 동의하지 않은 상태는 철회인지 처음부터 안 한 것인지 모르므로
 * '철회'라고 쓰지 않는다(A-01).
 */
export function marketingStateLabel(agreed: boolean, changedAt: string | null) {
    const date = kstDateLabel(changedAt)
    if (agreed)
        return `밥먹댕 광고성 알림 수신을 ${date ? `${date} ` : ''}동의했어요.`
    return `밥먹댕 광고성 알림 수신: 동의하지 않음${date ? ` (${date} 기준)` : ''}`
}

/** "2026-11-29T21:30:00" → "2026년 11월 29일". 없거나 못 읽으면 빈 글자 */
function kstDateLabel(changedAt: string | null) {
    const m = kstDate(changedAt)?.match(/^(\d{4})-(\d{2})-(\d{2})/)
    return m ? `${m[1]}년 ${Number(m[2])}월 ${Number(m[3])}일` : ''
}

// 서버는 KST 로컬 시각("2026-11-29T21:30:00")을 준다. 혹시 UTC(Z)나 시차가 붙어 오면 KST 날짜로 바꾼다.
function kstDate(value: string | null): string | null {
    if (!value) return null
    if (!/(Z|[+-]\d{2}:?\d{2})$/.test(value)) return value
    const t = Date.parse(value)
    if (Number.isNaN(t)) return null
    return new Date(t + 9 * 3600 * 1000).toISOString()
}
