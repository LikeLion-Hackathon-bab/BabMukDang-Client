// 여러 명을 좁은 자리에 보일 때 앞의 몇 명과 남은 수로 나눈다(C-QA13).
// 자리가 max 칸이면 다 들어갈 때는 모두 보이고, 넘치면 마지막 칸을 '+N'으로 쓴다.
// 그래서 칸 수는 언제나 max 이하이고, '+1'처럼 한 명 때문에 칸을 쓰는 일이 없다.
// 대기실·완료 화면 사진 칸 수. 좁은 화면(320px)에서도 한 줄에 들어가는 수
export const AVATAR_SLOTS = 4

export function stackMembers<T>(
    items: readonly T[],
    max: number
): { shown: T[]; more: number } {
    const size = Math.max(1, Math.floor(max))
    if (items.length <= size) return { shown: [...items], more: 0 }
    const shown = items.slice(0, size - 1)
    return { shown, more: items.length - shown.length }
}

// 이름 줄: 사진 칸과 같은 사람까지 쓰고 'A, B, C 외 7명'. 다 들어가면 'A, B, C, D'
export function namesWithMore(names: readonly string[], max: number): string {
    const { shown, more } = stackMembers(names, max)
    return more > 0 ? `${shown.join(', ')} 외 ${more}명` : shown.join(', ')
}
