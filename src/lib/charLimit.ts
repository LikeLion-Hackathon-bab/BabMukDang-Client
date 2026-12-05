/** 남은 글자 수를 보일 때(한도의 80% 이상). 한도가 없으면 보이지 않는다(AX-07) */
export function shouldShowCount(length: number, max?: number): boolean {
    return typeof max === 'number' && max > 0 && length >= Math.floor(max * 0.8)
}

/** 붙여넣은 글이 한도를 넘어 잘리는지. 선택한 부분은 붙여넣은 글로 바뀐다 */
export function pasteOverflows(
    current: string,
    pasted: string,
    selectionStart: number | null,
    selectionEnd: number | null,
    max?: number
): boolean {
    if (typeof max !== 'number' || max <= 0) return false
    const start = selectionStart ?? current.length
    const end = selectionEnd ?? current.length
    return current.length - (end - start) + pasted.length > max
}
