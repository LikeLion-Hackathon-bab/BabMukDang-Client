// 홈 당겨서 새로고침(C-PTR1)에 쓰는 계산과 메뉴 고르기.
// 화면과 떨어진 순수 함수만 둔다(단위 시험 대상).

import { ALLERGY_OPTIONS } from '@/apis/foodCodes'
import { allergyGroupOf } from './allergyGroup'

/** 이만큼 당기면 놓았을 때 새로고침한다(화면에 보이는 거리, px). 손가락으로는 약 135px. */
export const PULL_TRIGGER = 56
/** 새로 불러오는 동안 안내를 이 높이로 붙잡아 둔다. */
export const PULL_HOLD = 60
/** 고무줄 저항의 기준 거리. 당길수록 점점 덜 내려가고 이 값을 넘지 않는다. */
export const PULL_LIMIT = 240
const RUBBER = 0.55

/**
 * 손가락이 아래로 움직인 거리 → 화면이 내려갈 거리.
 * iOS 스크롤 끝 고무줄과 같은 식: (1 - 1 / (x·c/d + 1))·d. 처음엔 손을 거의 따라오고,
 * 멀리 당길수록 부드럽게 무거워진다(딱 멈추는 상한이 없다).
 */
export function dampPull(fingerDy: number): number {
    if (!(fingerDy > 0)) return 0
    return (1 - 1 / ((fingerDy * RUBBER) / PULL_LIMIT + 1)) * PULL_LIMIT
}

/** dampPull 의 역. 화면 거리 y 만큼 내려가려면 손가락이 얼마나 움직였어야 하는지. */
export function undampPull(y: number): number {
    if (!(y > 0)) return 0
    const v = Math.min(y, PULL_LIMIT - 1)
    return (PULL_LIMIT / RUBBER) * (v / (PULL_LIMIT - v))
}

/**
 * 첫 움직임으로 당기기를 시작할지 정한다.
 * 목록이 맨 위이고, 아래쪽으로, 가로보다 세로로 더 움직였을 때만.
 * 가로 사진 넘기기나 위로 스크롤은 그대로 둔다.
 */
export function shouldStartPull(
    scrollTop: number,
    dx: number,
    dy: number
): boolean {
    return scrollTop <= 0 && dy > 0 && dy >= Math.abs(dx)
}

export type MenuPick = {
    id: string
    name: string
    // 들어 있을 수 있는 재료 묶음(알레르기·못 먹는 것 선택지 코드, apis/foodCodes ALLERGY_OPTIONS).
    // 재료 낱말에서 묶음을 얻고(새우 → 갑각류), 낱말로 못 얻는 것(멸치 육수의 생선, 내장 등)은 따로 붙인다.
    // 알레르기는 넉넉히 빼는 편이 안전해서, 들어갈 수 있으면 넣는다.
    avoid?: string[]
    // 들어 있을 수 있는 재료 낱말(INGREDIENT_WORDS 의 대표 낱말). 직접 입력한 알레르기를 이 낱말과도 맞춰 본다
    ingredients?: string[]
}

// 재료 대표 낱말 → 같은 뜻으로 입력할 만한 낱말. 식품 알레르기 유발물질 표시 대상(알류·우유·메밀·땅콩·대두·밀·
// 고등어·게·새우·돼지고기·복숭아·토마토·아황산류·호두·닭고기·쇠고기·오징어·조개류·잣)과 메뉴에 자주 드는 재료.
// 직접 입력은 낱말 하나를 통째로 맞춘다('돈'·'소'처럼 짧은 낱말도 다른 낱말 안에서 찾지 않는다).
export const INGREDIENT_WORDS: Record<string, string[]> = {
    계란: ['계란', '달걀', '알류', '난류', '메추리알'],
    우유: [
        '우유',
        '유제품',
        '치즈',
        '버터',
        '유당',
        '생크림',
        '요거트',
        '요구르트'
    ],
    메밀: ['메밀', '모밀'],
    땅콩: ['땅콩', '피넛'],
    대두: ['대두', '콩', '두부', '메주'],
    밀: ['밀', '밀가루', '글루텐', '소맥'],
    고등어: ['고등어'],
    게: ['게', '꽃게', '대게', '킹크랩', '게맛살', '맛살'],
    새우: ['새우', '새우젓', '대하'],
    돼지고기: ['돼지고기', '돼지', '돈육', '돈', '삼겹살', '햄', '베이컨'],
    복숭아: ['복숭아'],
    토마토: ['토마토', '케첩', '케찹'],
    아황산류: ['아황산류', '아황산', '아황산염'],
    호두: ['호두'],
    닭고기: ['닭고기', '닭', '치킨', '계육'],
    쇠고기: ['쇠고기', '소고기', '소', '우육', '한우', '비프'],
    오징어: ['오징어'],
    조개류: [
        '조개류',
        '조개',
        '굴',
        '전복',
        '홍합',
        '바지락',
        '꼬막',
        '가리비'
    ],
    잣: ['잣'],
    연어: ['연어'],
    멸치: ['멸치'],
    김치: ['김치'],
    간장: ['간장'],
    고추장: ['고추장'],
    된장: ['된장'],
    춘장: ['춘장']
}

// 간장·고추장·된장·춘장은 보통 콩과 밀로 만든다. 이 장이 든 메뉴는 대두·밀도 든 것으로 본다
const SAUCES = ['간장', '고추장', '된장', '춘장']

const WORD_TO_INGREDIENT = new Map<string, string>()
for (const [main, words] of Object.entries(INGREDIENT_WORDS))
    for (const word of words) WORD_TO_INGREDIENT.set(word, main)

// 표에 오타가 있으면 개발 중에만 바로 알린다. 배포본에서는 그 낱말만 빼고 화면은 그대로 뜬다
const devAssert = (ok: boolean, message: string) => {
    if (!ok && import.meta.env.DEV) throw new Error(message)
    return ok
}

const tag = (...labels: string[]): string[] =>
    labels.flatMap(label => {
        const found = ALLERGY_OPTIONS.find(o => o.label === label)
        return devAssert(Boolean(found), `모르는 재료 묶음: ${label}`)
            ? [found!.code]
            : []
    })

// 메뉴 하나. 재료 낱말(INGREDIENT_WORDS 대표 낱말)과 낱말로 못 얻는 묶음 이름(ALLERGY_OPTIONS 라벨)을 받는다
export const defineMenu = (
    id: string,
    name: string,
    ingredients: string[],
    groups: string[] = []
): MenuPick => {
    const words = ingredients.filter(word =>
        devAssert(word in INGREDIENT_WORDS, `모르는 재료: ${word}`)
    )
    if (words.some(word => SAUCES.includes(word))) words.push('대두', '밀')
    const unique = [...new Set(words)]
    const avoid = new Set(tag(...groups))
    for (const word of unique) {
        const group = allergyGroupOf(word)
        if (group) avoid.add(group.code)
    }
    return { id, name, avoid: [...avoid], ingredients: unique }
}

// 식사 메뉴만, 종류가 고르게(한식·중식·일식·양식·분식). 반찬·김치·떡은 넣지 않는다.
// id 는 categories.json 의 메뉴 코드. 사진은 그 목록에서 찾는다(사진 출처 화면과 같은 사진).
// 재료는 소켓 추천의 메뉴 재료표(menu-profile)에 흔한 조리법에서 빠진 것(김치의 새우젓, 국수 육수의 멸치,
// 김밥 맛살의 게 등)을 더했다.
export const PULL_MENUS: MenuPick[] = [
    defineMenu('01014001', '김치볶음밥', [
        '김치',
        '새우',
        '돼지고기',
        '계란',
        '간장'
    ]),
    defineMenu('01014004', '비빔밥', ['계란', '쇠고기', '고추장']),
    defineMenu('01014010', '오므라이스', ['계란', '우유', '토마토', '밀']),
    defineMenu('01015010', '제육덮밥', ['돼지고기', '고추장', '간장']),
    defineMenu(
        '01015013',
        '카레라이스',
        ['밀', '우유', '돼지고기', '쇠고기'],
        ['강한 향신료']
    ),
    defineMenu(
        '01015012',
        '순대국밥',
        ['돼지고기', '새우', '대두'],
        ['내장류', '특수부위', '특이 식감']
    ),
    defineMenu('01015018', '돼지국밥', ['돼지고기', '새우'], ['특수부위']),
    defineMenu(
        '01016020',
        '김밥',
        ['계란', '돼지고기', '게', '밀', '간장'],
        ['생선']
    ),
    defineMenu(
        '01016011',
        '연어초밥',
        ['연어', '간장'],
        ['생선', '비린 해산물']
    ),
    defineMenu('02011027', '자장면', ['밀', '춘장', '돼지고기']),
    defineMenu(
        '02011029',
        '짬뽕',
        ['밀', '새우', '오징어', '조개류', '돼지고기'],
        ['비린 해산물']
    ),
    defineMenu('02011013', '물냉면', ['메밀', '밀', '계란', '쇠고기']),
    defineMenu(
        '02011036',
        '해물칼국수',
        ['밀', '조개류', '새우', '오징어', '게'],
        ['비린 해산물']
    ),
    defineMenu(
        '02011028',
        '잔치국수',
        ['밀', '계란', '멸치', '간장'],
        ['생선']
    ),
    defineMenu('02011035', '토마토 스파게티', ['밀', '토마토', '우유']),
    defineMenu('02011020', '쌀국수', ['쇠고기'], ['강한 향신료', '생선']),
    defineMenu('02011024', '우동', ['밀', '간장'], ['생선']),
    defineMenu('04013014', '삼계탕', ['닭고기', '잣']),
    defineMenu('04013015', '설렁탕', ['쇠고기', '밀'], ['특수부위']),
    defineMenu('04013003', '감자탕', ['돼지고기', '된장']),
    defineMenu(
        '04016001',
        '부대찌개',
        ['돼지고기', '쇠고기', '우유', '밀', '대두', '고추장'],
        ['갑각류', '생선']
    ),
    defineMenu('04017001', '된장찌개', ['된장', '조개류', '멸치'], ['생선']),
    defineMenu('04019001', '김치찌개', ['김치', '돼지고기', '새우', '대두']),
    defineMenu(
        '04019004',
        '순두부찌개',
        ['대두', '계란', '조개류', '새우', '오징어'],
        ['비린 해산물']
    ),
    defineMenu('05012004', '찜닭', ['닭고기', '간장']),
    defineMenu('06012001', '닭갈비', ['닭고기', '고추장']),
    defineMenu('06012005', '불고기', ['쇠고기', '간장']),
    defineMenu('06012010', '함박스테이크', [
        '쇠고기',
        '돼지고기',
        '계란',
        '우유',
        '밀',
        '토마토'
    ]),
    defineMenu('10012003', '돈가스', [
        '돼지고기',
        '밀',
        '계란',
        '우유',
        '토마토',
        '대두'
    ]),
    defineMenu('10012005', '양념치킨', [
        '닭고기',
        '밀',
        '땅콩',
        '토마토',
        '대두'
    ])
]

/** 내 알레르기·못 먹는 것(E-02). 선택지 코드와 직접 입력한 글자 */
export type MenuAvoid = { codes: Set<string>; words: string[] }

const squash = (s: string) => s.replace(/\s+/g, '')

/**
 * 프로필 상세의 알레르기·못 먹는 것 → 피할 묶음.
 * 직접 입력한 글자도 묶음에 들면(새우 → 갑각류) 그 묶음으로 뺀다. 글자 자체는 메뉴 이름과도 맞춰 본다.
 */
export function menuAvoidOf(profile: {
    allergies?: { code: string }[] | null
    dislikes?: { code: string }[] | null
    customAllergyLabels?: string[] | null
    customDislikedFoods?: string[] | null
}): MenuAvoid {
    const codes = new Set<string>()
    for (const item of [
        ...(profile.allergies ?? []),
        ...(profile.dislikes ?? [])
    ])
        if (item?.code) codes.add(item.code)
    const words: string[] = []
    for (const raw of [
        ...(profile.customAllergyLabels ?? []),
        ...(profile.customDislikedFoods ?? [])
    ]) {
        const word = squash(raw ?? '')
        if (!word) continue
        const group = allergyGroupOf(word)
        if (group) codes.add(group.code)
        words.push(word)
    }
    return { codes, words }
}

/**
 * 이 메뉴가 내 알레르기·못 먹는 것에 걸리는지.
 * 직접 입력한 글자는 메뉴 이름에 들어 있거나, 같은 뜻의 재료 낱말(돼지 → 돼지고기, 콩 → 대두)이 메뉴 재료에 있으면 걸린다.
 */
export function menuIsAvoided(menu: MenuPick, avoid: MenuAvoid): boolean {
    if (avoid.codes.has(menu.id)) return true
    if ((menu.avoid ?? []).some(code => avoid.codes.has(code))) return true
    const name = squash(menu.name)
    const ingredients = menu.ingredients ?? []
    return avoid.words.some(word => {
        if (name.includes(word)) return true
        const main = WORD_TO_INGREDIENT.get(word)
        return main !== undefined && ingredients.includes(main)
    })
}

/** 걸리는 메뉴를 뺀 목록. 다 걸리면 빈 목록(배너는 메뉴 없이 "오늘은 뭐 먹을까요?") */
export function menusFor(
    avoid: MenuAvoid,
    list: MenuPick[] = PULL_MENUS
): MenuPick[] {
    return list.filter(menu => !menuIsAvoided(menu, avoid))
}

/** 바로 앞에 보인 메뉴(지금 배너 메뉴 포함)는 빼고 하나 고른다. 고를 메뉴가 없으면 null. */
export function pickNextMenu(
    excludeIds: (string | null | undefined)[],
    random: () => number = Math.random,
    list: MenuPick[] = PULL_MENUS
): MenuPick | null {
    if (list.length === 0) return null
    const filtered = list.filter(m => !excludeIds.includes(m.id))
    const pool = filtered.length > 0 ? filtered : list
    const i = Math.min(pool.length - 1, Math.floor(random() * pool.length))
    return pool[Math.max(0, i)]
}

/** 기기 시각으로 끼니 이름. 5~10시 아침, 10~15시 점심, 15~21시 저녁, 그 밖은 야식. */
export function mealLabel(hour: number): '아침' | '점심' | '저녁' | '야식' {
    if (hour >= 5 && hour < 10) return '아침'
    if (hour >= 10 && hour < 15) return '점심'
    if (hour >= 15 && hour < 21) return '저녁'
    return '야식'
}

const STORAGE_KEY = 'home.menuPick'

/** 홈 배너에 보일 메뉴. 다른 화면에 다녀와도 같은 메뉴가 보이게 탭 동안만 기억한다. */
export function readMenuPick(): MenuPick | null {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        const v = JSON.parse(raw) as Partial<MenuPick>
        const found = PULL_MENUS.find(m => m.id === v?.id)
        return found ?? null
    } catch {
        return null
    }
}

export function saveMenuPick(pick: MenuPick) {
    try {
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ id: pick.id }))
    } catch {
        // 저장이 막힌 브라우저(사생활 보호 모드 등)는 이번 화면에서만 보인다
    }
}
