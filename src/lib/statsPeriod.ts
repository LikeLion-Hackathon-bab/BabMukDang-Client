import { kstParts } from './serverTime'

// 통계·밥 인증 내역의 기간. 날짜는 한국 날짜(YYYY-MM-DD), 양끝 포함.
// 서버(GET /members/me/statistics)는 from>to, to>오늘, 366일 초과를 400 으로 거절하므로 화면에서 먼저 막는다.
export type PeriodKey = 'all' | '7d' | '30d' | '3m' | 'custom'
export interface DateRange {
    from: string
    to: string
}

export const PERIOD_LABELS: Record<PeriodKey, string> = {
    all: '전체',
    '7d': '최근 7일',
    '30d': '최근 30일',
    '3m': '최근 3개월',
    custom: '직접 선택'
}
export const MAX_PERIOD_DAYS = 366
/** 서버가 400 INVALID_PERIOD 로 거절했을 때(기기 날짜가 어긋나 오늘이 다를 때 등) */
export const PERIOD_REJECTED =
    '기간을 다시 골라 주세요. 오늘 이후나 1년이 넘는 기간은 볼 수 없어요.'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const pad = (n: number) => String(n).padStart(2, '0')

export function kstTodayIso(now = Date.now()): string {
    const { year, month, day } = kstParts(new Date(now))
    return `${year}-${pad(month)}-${pad(day)}`
}

function toUtc(iso: string): Date | null {
    if (!ISO_DATE.test(iso)) return null
    const [y, m, d] = iso.split('-').map(Number)
    const date = new Date(Date.UTC(y, m - 1, d))
    // 2월 30일 같은 없는 날은 거른다
    if (date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
    return date
}

const fromUtc = (date: Date) =>
    `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`

export function addDays(iso: string, days: number): string {
    const date = toUtc(iso)
    if (!date) return iso
    date.setUTCDate(date.getUTCDate() + days)
    return fromUtc(date)
}

/** 양끝 포함 일수. 날짜가 틀리면 NaN */
export function daysInclusive(from: string, to: string): number {
    const a = toUtc(from)
    const b = toUtc(to)
    if (!a || !b) return NaN
    return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1
}

/** 미리 정한 기간. 오늘을 포함한다(최근 7일 = 오늘과 앞 6일). 3개월은 달력 기준, 없는 날은 그달 끝날. */
export function presetRange(
    key: '7d' | '30d' | '3m',
    today: string
): DateRange {
    if (key === '7d') return { from: addDays(today, -6), to: today }
    if (key === '30d') return { from: addDays(today, -29), to: today }
    const [y, m, d] = today.split('-').map(Number)
    const lastDay = new Date(Date.UTC(y, m - 3, 0)).getUTCDate()
    const start = new Date(Date.UTC(y, m - 4, Math.min(d, lastDay)))
    return { from: addDays(fromUtc(start), 1), to: today }
}

/** 직접 고른 기간 검사. 문제가 없으면 null */
export function periodError(
    from: string,
    to: string,
    today: string
): string | null {
    if (!from || !to) return '시작일과 종료일을 모두 골라 주세요.'
    if (!toUtc(from) || !toUtc(to)) return '날짜를 다시 확인해 주세요.'
    if (from > to) return '시작일이 종료일보다 늦어요.'
    if (to > today) return '오늘 이후 날짜는 고를 수 없어요.'
    if (daysInclusive(from, to) > MAX_PERIOD_DAYS)
        return '기간은 1년까지 고를 수 있어요.'
    return null
}

/** 주소의 period·from·to 를 읽는다. 기간을 정할 수 없으면 range 가 null(전체 또는 오류) */
export function resolvePeriod(
    params: {
        period?: string | null
        from?: string | null
        to?: string | null
    },
    today: string,
    allowed: PeriodKey[],
    fallback: PeriodKey
): {
    key: PeriodKey
    from: string
    to: string
    range: DateRange | null
    error: string | null
} {
    const key = allowed.includes(params.period as PeriodKey)
        ? (params.period as PeriodKey)
        : fallback
    if (key === 'all')
        return { key, from: '', to: '', range: null, error: null }
    if (key !== 'custom') {
        const range = presetRange(key, today)
        return { key, ...range, range, error: null }
    }
    // 직접 선택을 처음 열면 최근 30일로 채운다
    const base = presetRange('30d', today)
    const from = params.from ?? base.from
    const to = params.to ?? base.to
    const error = periodError(from, to, today)
    return { key, from, to, range: error ? null : { from, to }, error }
}

/** 'YYYY-MM-DD' → 'YYYY.M.D' */
export function formatPeriodDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number)
    return `${y}.${m}.${d}`
}
