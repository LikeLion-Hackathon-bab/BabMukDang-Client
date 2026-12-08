// 메뉴 카테고리(이름·사진) 목록. CDN의 categories.json 하나를 앱 전체가 같이 쓴다.
// 대기실(SocketProvider)에 들어갈 때마다 다시 받지 않도록 한 번 받은 결과를 재사용하고,
// 실패하면 비워서 다음에 들어올 때 다시 받는다.

export type MenuCategory = {
    id: string
    name: string
    aspectRatio: number
    placeholder: { blurhash: string; thumbhashDataURL: string }
    images: {
        src: string
        avifSrcset: string
    }
    priority?: boolean
}

let cached: Promise<MenuCategory[]> | null = null

export function loadMenuCategories(
    url = `${import.meta.env.VITE_CDN_URL}/categories.json`
): Promise<MenuCategory[]> {
    if (cached) return cached
    cached = fetch(url)
        .then(res => {
            if (!res.ok) throw new Error(`categories.json ${res.status}`)
            return res.json()
        })
        .then(data => {
            if (!Array.isArray(data))
                throw new Error('categories.json 형식이 배열이 아닙니다.')
            return data as MenuCategory[]
        })
        .catch(error => {
            cached = null
            throw error
        })
    return cached
}

/** 시험용: 받아 둔 목록을 비운다. */
export function resetMenuCategoriesCache() {
    cached = null
}

// 음식이 아닌 항목(빈 칸·시험용·식별 불가·숟가락)은 메뉴 고르기 화면에서 뺀다.
const NON_FOOD_IDS = new Set([
    '00000000',
    '00000001',
    '00000002',
    '15011018',
    '15011019',
    'spoon'
])
const NON_FOOD_NAMES = new Set(['blank', 'test', '식별불가', '숟가락'])

// 이름이 숫자뿐인 항목은 라벨 대신 코드("01012005")가 들어간 것이라 고를 수 없다(AI 점검 O-4).
const CODE_ONLY_NAME = /^\d+$/

export function isFoodCategory(category: Pick<MenuCategory, 'id' | 'name'>) {
    const name = (category.name ?? '').trim()
    if (!name || NON_FOOD_IDS.has(String(category.id))) return false
    if (CODE_ONLY_NAME.test(name.replace(/\s/g, ''))) return false
    return !NON_FOOD_NAMES.has(name.toLowerCase().replace(/\s/g, ''))
}
