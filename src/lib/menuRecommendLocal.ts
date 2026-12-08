// AI 메뉴 추천 화면(MenuRecommendPage)에서 화면 안에서만 바꾸는 값(숨김·고름·평가)과 그 계산.
import type {
    MenuRecommendationDetail,
    MenuRecommendationItem,
    RecentMode,
    RecommendationRating
} from '@/apis/recommendation'

export const RECENT_MODE_KEY = 'reco.recentMode'
export const RECENT_REASON = '최근에 먹은 메뉴예요'

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>

// 저장소를 못 쓰면(사파리 사생활 보호 등) 기본값(EXCLUDE).
// localStorage 는 읽는 것만으로 오류가 날 수 있어(사이트 데이터 차단) try 안에서 꺼낸다
export const readRecentMode = (storage?: KeyValueStorage): RecentMode => {
    try {
        return (storage ?? localStorage).getItem(RECENT_MODE_KEY) === 'PENALIZE'
            ? 'PENALIZE'
            : 'EXCLUDE'
    } catch {
        return 'EXCLUDE'
    }
}
export const saveRecentMode = (mode: RecentMode, storage?: KeyValueStorage) => {
    try {
        const target = storage ?? localStorage
        target.setItem(RECENT_MODE_KEY, mode)
    } catch {
        // 저장 못 해도 이번 화면에서는 고른 대로 쓴다.
    }
}

export type Picked = { code: string | null; label: string }
// 추천 한 번(recommendationId)마다 화면에서 바꾼 것. id가 바뀌면 비운다.
export type LocalState = {
    id: number | undefined
    hidden: string[]
    selected: Picked | null
    rating: RecommendationRating | null
    // 사용자가 이 추천에서 무엇이든 바꿨는지(늦게 온 상세로 덮지 않기)
    touched: boolean
}
export const emptyLocal = (id: number | undefined): LocalState => ({
    id,
    hidden: [],
    selected: null,
    rating: null,
    touched: false
})

/**
 * id 추천의 화면 값을 고친다. prev 가 다른 추천 것이면 id 가 지금 추천(currentId)일 때만 빈 값에서 시작하고,
 * 이미 지난 추천이면 아무것도 바꾸지 않는다(늦게 온 응답이 '다시 추천'으로 바뀐 화면을 덮지 않게).
 */
export function patchLocal(
    prev: LocalState,
    id: number | undefined,
    currentId: number | undefined,
    fn: (base: LocalState) => Partial<LocalState>,
    byUser = false
): LocalState {
    const base =
        prev.id === id ? prev : id === currentId ? emptyLocal(id) : null
    if (!base) return prev
    return { ...base, ...fn(base), touched: base.touched || byUser }
}

/** 10분 안 같은 조건이라 다시 받은 추천의 상세(이미 고른 것·숨긴 것)로 채운다. 그사이 사용자가 바꿨으면 그대로 둔다 */
export function localFromDetail(
    prev: LocalState,
    detail: MenuRecommendationDetail,
    recId: number | undefined
): LocalState {
    if (prev.id === recId && prev.touched) return prev
    return {
        id: recId,
        hidden: detail.feedback?.notInterested ?? [],
        selected: detail.selected
            ? { code: detail.selected.code, label: detail.selected.label }
            : null,
        rating: detail.feedback?.rating ?? null,
        touched: false
    }
}

export const addHidden = (hidden: string[], code: string) =>
    hidden.includes(code) ? hidden : [...hidden, code]
export const removeHidden = (hidden: string[], code: string) =>
    hidden.filter(c => c !== code)

export const itemKey = (item: MenuRecommendationItem) => item.code ?? item.label

/** 숨긴 메뉴를 뺀 목록. 코드가 없는 메뉴(옛 서버)는 숨길 수 없어 늘 보인다 */
export const visibleItems = (
    items: MenuRecommendationItem[],
    hidden: string[]
) => items.filter(item => !item.code || !hidden.includes(item.code))

export const isPicked = (
    selected: Picked | null,
    item: MenuRecommendationItem
) => selected != null && (selected.code ?? selected.label) === itemKey(item)

/** '최근에 먹었어요' 표가 붙은 메뉴는 같은 뜻의 이유 문장을 빼고 보여 준다 */
export const reasonsOf = (item: MenuRecommendationItem) =>
    item.recent ? item.reasons.filter(r => r !== RECENT_REASON) : item.reasons
