// 메뉴 후보가 AI 추천인지 판단한다.
// 새 Socket(socket-followups §11)은 availableMenus[].recommended 를 보낸다. 재시작 전에 만든 메뉴판이나
// 옛 Socket 에는 이 값이 없으니, 그때는 Socket 이 채우는 기본 메뉴(menu ballot 의 FALLBACK_MENUS)인지로 대신 판단한다.
export const FALLBACK_MENU_CODES = new Set([
    '01014004',
    '04017001',
    '10012003',
    '02011029',
    '01015010',
    '02011013',
    '08014001',
    '01016011',
    '01014001',
    '02011036'
])

export function isAiRecommended(menu: {
    code: number | string
    recommended?: unknown
}): boolean {
    if (typeof menu.recommended === 'boolean') return menu.recommended
    return !FALLBACK_MENU_CODES.has(String(menu.code))
}

// 메뉴판 첫 상태의 place(새 Socket): 약속 장소가 식당이면 {placeName, label}. 모양이 다르면 null
export function menuPlaceOf(
    initialState: unknown
): { placeName: string; label: string } | null {
    const place = (initialState as { place?: unknown } | null)?.place as
        | { placeName?: unknown; label?: unknown }
        | undefined
    if (!place || typeof place !== 'object') return null
    const { placeName, label } = place
    if (typeof placeName !== 'string' || !placeName.trim()) return null
    if (typeof label !== 'string' || !label.trim()) return null
    return { placeName: placeName.trim(), label: label.trim() }
}
