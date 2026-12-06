// 같은 닉네임 구분 표시(C-05·A-07·D-10). 닉네임은 겹쳐도 된다(카카오톡·당근처럼). 대신 회원마다 바뀌지 않는 짧은 번호를 붙인다.
// 회원 번호를 그대로 보이면 가입 순서·회원 수가 드러나므로 섞는다. 자릿수가 같은 번호끼리는 1:1(곱하는 수가 10과 서로소)이라
// 두 회원이 같은 표시를 갖지 않는다. 4자리를 넘는 번호는 자릿수가 늘어 겹치지 않는다.
const MULTIPLIER = 7919
const OFFSET = 3571

export function memberTag(memberId: number | string): string {
    const id = Math.trunc(Number(memberId))
    if (!Number.isFinite(id) || id <= 0) return ''
    const width = Math.max(4, String(id).length)
    const mod = 10 ** width
    const n = ((id % mod) * MULTIPLIER + OFFSET) % mod
    return `#${String(n).padStart(width, '0')}`
}

/** 한 목록 안에서 닉네임이 겹치는 사람들의 id. 이들만 이름 옆에 구분 번호를 붙인다 */
export function sameNameIds(
    people: { id: number | string; name: string | null | undefined }[]
): Set<string> {
    const byName = new Map<string, string[]>()
    for (const p of people) {
        const name = p.name?.trim()
        if (!name) continue
        const ids = byName.get(name) ?? []
        if (!ids.includes(String(p.id))) ids.push(String(p.id))
        byName.set(name, ids)
    }
    const out = new Set<string>()
    for (const ids of byName.values())
        if (ids.length > 1) ids.forEach(id => out.add(id))
    return out
}

/** 이름이 겹치는 사람(sameNameIds 에 든 id)이면 이름 뒤에 구분 번호를 붙인다 */
export function nameWithTag(
    name: string,
    memberId: number | string,
    sameName: Set<string>
): string {
    return sameName.has(String(memberId))
        ? `${name} ${memberTag(memberId)}`
        : name
}
