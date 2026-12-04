// 홈 당겨서 새로고침(C-PTR1)에 쓰는 계산과 메뉴 고르기.
// 화면과 떨어진 순수 함수만 둔다(단위 시험 대상).

/** 이만큼 당기면 놓았을 때 새로고침한다(화면에 보이는 거리, px). */
export const PULL_TRIGGER = 64
/** 더 당겨도 이 이상 내려가지 않는다. */
export const PULL_MAX = 112
/** 새로 불러오는 동안 안내를 이 높이로 붙잡아 둔다. */
export const PULL_HOLD = 64
/** 손가락이 움직인 거리의 절반만 내려간다(저항감, iOS·안드로이드 기본과 비슷한 느낌). */
const RESISTANCE = 0.5

/** 손가락이 아래로 움직인 거리 → 화면이 내려갈 거리. */
export function dampPull(fingerDy: number): number {
    if (!(fingerDy > 0)) return 0
    return Math.min(PULL_MAX, fingerDy * RESISTANCE)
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

export type MenuPick = { id: string; name: string }

// 식사 메뉴만, 종류가 고르게(한식·중식·일식·양식·분식). 반찬·김치·떡은 넣지 않는다.
// id 는 categories.json 의 메뉴 코드. 사진은 그 목록에서 찾는다(사진 출처 화면과 같은 사진).
export const PULL_MENUS: MenuPick[] = [
    { id: '01014001', name: '김치볶음밥' },
    { id: '01014004', name: '비빔밥' },
    { id: '01014010', name: '오므라이스' },
    { id: '01015010', name: '제육덮밥' },
    { id: '01015013', name: '카레라이스' },
    { id: '01015012', name: '순대국밥' },
    { id: '01015018', name: '돼지국밥' },
    { id: '01016020', name: '김밥' },
    { id: '01016011', name: '연어초밥' },
    { id: '02011027', name: '자장면' },
    { id: '02011029', name: '짬뽕' },
    { id: '02011013', name: '물냉면' },
    { id: '02011036', name: '해물칼국수' },
    { id: '02011028', name: '잔치국수' },
    { id: '02011035', name: '토마토 스파게티' },
    { id: '02011020', name: '쌀국수' },
    { id: '02011024', name: '우동' },
    { id: '04013014', name: '삼계탕' },
    { id: '04013015', name: '설렁탕' },
    { id: '04013003', name: '감자탕' },
    { id: '04016001', name: '부대찌개' },
    { id: '04017001', name: '된장찌개' },
    { id: '04019001', name: '김치찌개' },
    { id: '04019004', name: '순두부찌개' },
    { id: '05012004', name: '찜닭' },
    { id: '06012001', name: '닭갈비' },
    { id: '06012005', name: '불고기' },
    { id: '06012010', name: '함박스테이크' },
    { id: '10012003', name: '돈가스' },
    { id: '10012005', name: '양념치킨' }
]

/** 바로 앞에 보인 메뉴(지금 배너 메뉴 포함)는 빼고 하나 고른다. */
export function pickNextMenu(
    excludeIds: (string | null | undefined)[],
    random: () => number = Math.random,
    list: MenuPick[] = PULL_MENUS
): MenuPick {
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
