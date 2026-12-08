/**
 * 가상 키보드가 화면을 가릴 때, 실제로 보이는 영역(visualViewport)의 위치·높이(AX-05).
 * - iOS Safari·Android Chrome 기본값(resizes-visual)은 키보드가 올라와도 레이아웃 높이(dvh)를 줄이지 않는다.
 *   그래서 bottom-0 시트의 아래쪽(입력칸)이 키보드 뒤로 가거나, 브라우저가 화면을 밀어 올려 시트 머리가 잘린다.
 * - 보이는 영역에 맞춰 놓으면 둘 다 막을 수 있다. 키보드가 없거나(가린 높이 120px 미만) 확대 중이면 null.
 */
export type VisibleBox = { top: number; height: number }

export function visibleBox(
    layoutHeight: number,
    vv: { height: number; offsetTop: number; scale?: number } | null
): VisibleBox | null {
    if (!vv) return null
    // 두 손가락 확대 중에는 건드리지 않는다
    if ((vv.scale ?? 1) > 1.01) return null
    const covered = layoutHeight - vv.height - vv.offsetTop
    if (covered < 120 && vv.offsetTop < 1) return null
    return { top: Math.round(vv.offsetTop), height: Math.round(vv.height) }
}
