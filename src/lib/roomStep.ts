import {
    announcementRouteMap,
    invitationRouteMap
} from '@/constants/onboardingRoute'

/**
 * 조율 단계 번호. 공고방은 5단계(장소 추가부터), 초대방은 7단계(날짜부터).
 * 대기실·완료처럼 번호가 없는 화면이면 null.
 */
export function roomStep(
    matchType: string | undefined,
    routeStage: string | undefined
): { current: number; total: number } | null {
    const map: Record<string, number> | undefined =
        matchType === 'invitation'
            ? invitationRouteMap
            : matchType === 'announcement'
              ? announcementRouteMap
              : undefined
    if (!map || !routeStage || !(routeStage in map)) return null
    return { current: map[routeStage], total: Object.keys(map).length }
}

type RecentMenus = { menuList?: unknown[] }[]

/**
 * 메뉴 빼기 단계에서 모두 최근 메뉴 기록이 없는지. 그러면 사람마다 '기록이 없어요'를 늘어놓지 않고
 * 빈 화면 하나와 '다음으로' 버튼을 보인다(C-RM2).
 */
export function allRecentMenusEmpty(
    initialState: { stage?: string; initialState?: unknown } | null | undefined
): boolean {
    if (!initialState || initialState.stage !== 'exclude-menu') return false
    const list = initialState.initialState as RecentMenus | undefined
    if (!Array.isArray(list) || list.length === 0) return false
    return list.every(
        u => !Array.isArray(u?.menuList) || u.menuList.length === 0
    )
}

export const EMPTY_RECENT_MENU_TITLE =
    '뺄 메뉴가 없어요.\n바로 메뉴를 골라볼까요?'
