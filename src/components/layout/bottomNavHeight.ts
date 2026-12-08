// 실제 하단 내비 높이(px)를 문서 루트의 CSS 변수로 알린다(BottomNavigation이 씀).
// Layout의 아래 여백과 공고 BottomSheet가 읽는다. 내비가 없으면 변수를 지워 각 사용처의 기본값
// (5.625rem = 16px 글자에서 90px)으로 돌아간다.
export const BOTTOM_NAV_HEIGHT_VAR = '--bottom-nav-height'
export const BOTTOM_NAV_RESIZE_EVENT = 'bottomnavresize'

export function readBottomNavHeight(): number | null {
    const v = parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(
            BOTTOM_NAV_HEIGHT_VAR
        )
    )
    return Number.isFinite(v) && v > 0 ? v : null
}
