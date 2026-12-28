import type { NewsKind, NewsView } from '@owner/apis/owner'
import { parseServerTime } from '@/lib/serverTime'

// 사용자 앱 동네소식(LocalNewsFeed)과 같은 이름
export const NEWS_KIND_LABEL: Record<NewsKind, string> = {
    COMMERCIAL_NEWS: '상권 소식',
    DISCOUNT_NEWS: '할인 소식',
    MEAL_NEWS: '식사 관련 소식'
}

export const NEWS_KINDS: { value: NewsKind; label: string }[] = [
    { value: 'DISCOUNT_NEWS', label: '할인' },
    { value: 'MEAL_NEWS', label: '식사' },
    { value: 'COMMERCIAL_NEWS', label: '상권' }
]

export const TITLE_MIN = 2
export const TITLE_MAX = 60
export const BODY_MAX = 1000
export const MAX_DAYS = 60
export const MAX_LIVE_NEWS = 10
const DAY_MS = 24 * 60 * 60 * 1000

// 서버가 막는 인터넷 주소(http, www., abc.com·가게.kr 같은 도메인)를 미리 알려 준다
const LINK =
    /(https?:\/\/|www\.|[0-9a-z가-힣-]+\.(com|net|org|kr|co|io|me|shop|site|xyz|app|ly|gl|info|biz|store)(\b|\/|$))/i

export function hasLink(text: string): boolean {
    return LINK.test(text)
}

// ---- 한국 시각 ----
// 서버는 시간대 없는 한국 시각을 쓴다. 입력 칸(datetime-local) 값도 한국 시각으로 본다.
const kstFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
})

/** Date → 'YYYY-MM-DDTHH:mm'(한국 시각, 입력 칸 값) */
export function toKstInput(date: Date): string {
    const p = Object.fromEntries(
        kstFormatter.formatToParts(date).map(x => [x.type, x.value])
    )
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`
}

/** 입력 칸 값 → 서버 값('YYYY-MM-DDTHH:mm:00'). 비면 null */
export function inputToServer(value: string): string | null {
    const v = value.trim()
    if (!v) return null
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? `${v}:00` : v
}

/** 서버 값 → 입력 칸 값 */
export function serverToInput(value: string | null | undefined): string {
    return value ? value.slice(0, 16) : ''
}

/** n일 뒤 그날 23:59(한국 시각) */
export function endOfDayAfter(days: number, now = new Date()): string {
    const day = toKstInput(new Date(now.getTime() + days * DAY_MS)).slice(0, 10)
    return `${day}T23:59`
}

export interface NewsForm {
    kind: NewsKind | ''
    title: string
    body: string
    imageUrl: string | null
    startAt: string // 입력 칸 값, 비면 지금
    endAt: string
}

export type NewsFormErrors = Partial<Record<keyof NewsForm, string>>

export function validateNewsForm(
    form: NewsForm,
    now = new Date()
): NewsFormErrors {
    const errors: NewsFormErrors = {}
    if (!form.kind) errors.kind = '소식 종류를 골라 주세요.'
    const title = form.title.trim()
    if (title.length < TITLE_MIN || title.length > TITLE_MAX)
        errors.title = `제목은 ${TITLE_MIN}~${TITLE_MAX}자로 써 주세요.`
    else if (/[\r\n]/.test(form.title))
        errors.title = '제목은 한 줄로 써 주세요.'
    else if (hasLink(title)) errors.title = '인터넷 주소는 넣을 수 없어요.'
    const body = form.body.trim()
    if (body.length < 1 || body.length > BODY_MAX)
        errors.body = `내용은 1~${BODY_MAX}자로 써 주세요.`
    else if (hasLink(body)) errors.body = '인터넷 주소는 넣을 수 없어요.'

    const start = form.startAt ? parseServerTime(`${form.startAt}:00`) : now
    if (!form.endAt) errors.endAt = '끝나는 때를 골라 주세요.'
    else {
        const end = parseServerTime(`${form.endAt}:00`)
        if (Number.isNaN(end.getTime()))
            errors.endAt = '끝나는 때를 다시 골라 주세요.'
        else if (end <= now) errors.endAt = '끝나는 때는 지금보다 뒤여야 해요.'
        else if (end <= start)
            errors.endAt = '끝나는 때는 시작보다 뒤여야 해요.'
        else if (end.getTime() - start.getTime() > MAX_DAYS * DAY_MS)
            errors.endAt = `게시 기간은 최대 ${MAX_DAYS}일이에요.`
    }
    if (form.startAt) {
        if (Number.isNaN(start.getTime()))
            errors.startAt = '시작하는 때를 다시 골라 주세요.'
        else if (start.getTime() - now.getTime() > MAX_DAYS * DAY_MS)
            errors.startAt = `시작은 ${MAX_DAYS}일 안으로 골라 주세요.`
    }
    return errors
}

// ---- 상태 ----
export type NewsGroup = 'live' | 'scheduled' | 'ended' | 'hidden'

export const NEWS_GROUP_LABEL: Record<NewsGroup, string> = {
    live: '게시 중',
    scheduled: '게시 예정',
    ended: '기간 끝남',
    hidden: '운영자가 내림'
}

export function newsGroup(news: NewsView, now = new Date()): NewsGroup {
    if (news.status === 'HIDDEN') return 'hidden'
    if (news.live) return 'live'
    if (parseServerTime(news.startAt) > now) return 'scheduled'
    if (parseServerTime(news.endAt) <= now) return 'ended'
    // 기간 안인데 보이지 않으면(가게 정지 등) 끝난 것과 같이 둔다
    return 'ended'
}

export function groupNews(list: NewsView[], now = new Date()) {
    const groups: Record<NewsGroup, NewsView[]> = {
        live: [],
        scheduled: [],
        ended: [],
        hidden: []
    }
    for (const n of list) groups[newsGroup(n, now)].push(n)
    return groups
}

/** 가게당 10개 한도에 세는 소식(안 끝난 게시 중·예정) */
export function countsTowardLimit(list: NewsView[], now = new Date()): number {
    return list.filter(n => {
        const g = newsGroup(n, now)
        return g === 'live' || g === 'scheduled'
    }).length
}

/** 카드 아래 줄 기간: '12월 13일 ~ 12월 20일' */
export function formatPeriod(
    startAt: string | null,
    endAt: string,
    now = new Date()
): string {
    const md = (v: string) => {
        const d = parseServerTime(v)
        const p = toKstInput(d)
        return `${Number(p.slice(5, 7))}월 ${Number(p.slice(8, 10))}일`
    }
    const start = startAt ? md(startAt) : md(toKstInput(now) + ':00')
    return `${start} ~ ${md(endAt)}`
}
