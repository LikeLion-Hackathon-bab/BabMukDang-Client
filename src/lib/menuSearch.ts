// 메뉴 이름 찾기. 이름 일부("찌개")와 초성("ㄷㅈㅉㄱ")을 둘 다 받는다.
// 메뉴 목록(categories.json, 400개 남짓)은 앱이 이미 받아 두므로 서버에 묻지 않고 바로 거른다.

const CHOSEONG = [
    'ㄱ',
    'ㄲ',
    'ㄴ',
    'ㄷ',
    'ㄸ',
    'ㄹ',
    'ㅁ',
    'ㅂ',
    'ㅃ',
    'ㅅ',
    'ㅆ',
    'ㅇ',
    'ㅈ',
    'ㅉ',
    'ㅊ',
    'ㅋ',
    'ㅌ',
    'ㅍ',
    'ㅎ'
]
const HANGUL_FIRST = 0xac00
const HANGUL_LAST = 0xd7a3
const PER_CHOSEONG = 21 * 28

/** 완성형 한글은 초성으로 바꾸고, 나머지 글자는 그대로 둔다. */
export function choseongOf(text: string): string {
    let out = ''
    for (const ch of text) {
        const code = ch.charCodeAt(0)
        out +=
            code >= HANGUL_FIRST && code <= HANGUL_LAST
                ? CHOSEONG[Math.floor((code - HANGUL_FIRST) / PER_CHOSEONG)]
                : ch
    }
    return out
}

const isChoseongOnly = (text: string) =>
    text.length > 0 && [...text].every(ch => CHOSEONG.includes(ch))

const squash = (text: string) => text.replace(/\s+/g, '').toLowerCase()

// 서버 메뉴 목록(TimeToEat menus.tsv)과 같게, 음식이 아닌 코드는 고를 수 없다
const NOT_A_MENU = new Set([
    '00000000',
    '00000001',
    '00000002',
    'spoon',
    '15011018',
    '15011019'
])

export function isPickableMenu(code: string): boolean {
    return /^\d{8}$/.test(code) && !NOT_A_MENU.has(code)
}

/**
 * 이름만 다르고 같은 음식인 메뉴: 숨길 코드 → 대표 코드. 고르는 목록에는 대표 하나만 보이고,
 * 숨긴 이름으로 찾아도 대표가 나온다. 예전에 숨긴 코드로 남긴 기록은 그대로 보인다(사진·이름 표시는 이 표를 쓰지 않는다).
 * 서버 같은 음식 묶음(TimeToEat menu/same-dish.tsv) 중 이름만 다른 쌍만 골랐다.
 * 감자탕(뼈해장국과 담는 방식이 다름)과 수육·보쌈(다른 음식)은 따로 둔다.
 */
export const SAME_DISH_CANONICAL: Record<string, string> = {
    // 냉모밀 → 메밀국수(표준어. 메밀국수 사진 그대로)
    '96010013': '02011012',
    // 순대국 → 순대국밥
    '04011010': '01015012',
    // 소불고기 → 불고기(불고기는 소고기가 기본)
    '06012008': '06012005',
    // 뼈다귀해장국 → 뼈해장국
    '04012004': '04013024'
}

const squashName = (text: string) => text.replace(/\s+/g, '')

/**
 * 고르는 목록용: 같은 음식은 대표 하나만 남기고, 숨긴 메뉴 이름·다른 이름을 대표의 다른 이름으로 붙인다.
 * 이름이 똑같은 메뉴(코드 두 개)도 앞의 것 하나만 남긴다. 대표가 목록에 없으면 숨기지 않는다.
 */
export function mergeSameDish<
    T extends { id: string; name: string; aliases?: string[] }
>(items: T[]): T[] {
    const ids = new Set(items.map(m => String(m.id)))
    const extraNames = new Map<string, string[]>()
    for (const m of items) {
        const to = SAME_DISH_CANONICAL[String(m.id)]
        if (to && ids.has(to))
            extraNames.set(to, [
                ...(extraNames.get(to) ?? []),
                m.name,
                ...(m.aliases ?? [])
            ])
    }
    const seenNames = new Set<string>()
    const out: T[] = []
    for (const m of items) {
        const to = SAME_DISH_CANONICAL[String(m.id)]
        if (to && ids.has(to)) continue
        const key = squashName(m.name)
        if (seenNames.has(key)) continue
        seenNames.add(key)
        const more = extraNames.get(String(m.id))
        out.push(
            more
                ? {
                      ...m,
                      aliases: [...new Set([...(m.aliases ?? []), ...more])]
                  }
                : m
        )
    }
    return out
}

/**
 * 검색어에 맞는 메뉴를 고른다. 이름이 검색어로 시작하는 것을 먼저, 그다음 이름 중간에 들어 있는 것,
 * 그다음 다른 이름(aliases, 예: 짜장면 → 자장면)에 걸리는 것. 검색어가 초성만이면 초성으로 비교한다. 빈 검색어는 빈 목록.
 */
export function searchMenus<
    T extends { id: string; name: string; aliases?: string[] }
>(items: T[], query: string, limit = 20): T[] {
    const q = squash(query)
    if (!q) return []
    const byChoseong = isChoseongOnly(q)
    const conv = (text: string) =>
        byChoseong ? choseongOf(squash(text)) : squash(text)
    const starts: T[] = []
    const contains: T[] = []
    const byAlias: T[] = []
    for (const item of mergeSameDish(items)) {
        if (!isPickableMenu(item.id)) continue
        const at = conv(item.name).indexOf(q)
        if (at === 0) starts.push(item)
        else if (at > 0) contains.push(item)
        else if ((item.aliases ?? []).some(a => conv(a).includes(q)))
            byAlias.push(item)
    }
    return [...starts, ...contains, ...byAlias].slice(0, limit)
}

/** 검색어와 이름이 같은 메뉴가 있는가(공백·대소문자 무시). 없으면 "그대로 기록하기"를 보인다. */
export function hasExactMenu(
    items: { name: string; aliases?: string[] }[],
    query: string
): boolean {
    const q = squash(query)
    return items.some(
        m =>
            squash(m.name) === q || (m.aliases ?? []).some(a => squash(a) === q)
    )
}

/** 직접 적는 메뉴 이름 길이(서버 MenuName.MAX_LENGTH와 같다). */
export const CUSTOM_MENU_MAX = 20
