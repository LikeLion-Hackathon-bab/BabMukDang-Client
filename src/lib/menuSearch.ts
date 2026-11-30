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
    for (const item of items) {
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
