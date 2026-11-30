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
 * 검색어에 맞는 메뉴를 고른다. 이름이 검색어로 시작하는 것을 먼저, 그다음 이름 중간에 들어 있는 것.
 * 검색어가 초성만이면 초성으로 비교한다. 빈 검색어는 빈 목록.
 */
export function searchMenus<T extends { id: string; name: string }>(
    items: T[],
    query: string,
    limit = 20
): T[] {
    const q = squash(query)
    if (!q) return []
    const byChoseong = isChoseongOnly(q)
    const starts: T[] = []
    const contains: T[] = []
    for (const item of items) {
        if (!isPickableMenu(item.id)) continue
        const name = squash(item.name)
        const target = byChoseong ? choseongOf(name) : name
        const at = target.indexOf(q)
        if (at === 0) starts.push(item)
        else if (at > 0) contains.push(item)
    }
    return [...starts, ...contains].slice(0, limit)
}
