// 최근 먹은 메뉴 빼기(exclude-menu) 상태 계산.
// 서버는 메뉴 주인이 아니라 '뺀 사람' 기준으로 제외 목록을 보낸다. 누구든 뺀 메뉴는 메뉴 후보에서 빠진다.
export interface ExcludedMenu {
    code: string
    label: string
}
export type ExclusionsByVoter = Record<string, ExcludedMenu[]>

export function splitExclusions(exclusions: ExclusionsByVoter, me: string) {
    const mine = new Map<string, ExcludedMenu>()
    const byOthers = new Set<string>()
    for (const [voter, menus] of Object.entries(exclusions))
        for (const m of menus ?? []) {
            if (voter === me) mine.set(m.code, m)
            else byOthers.add(m.code)
        }
    const totalOut = new Set([...mine.keys(), ...byOthers]).size
    return { mine, byOthers, totalOut }
}

export function exclusionsFromList(
    list: { userId: string | number; exclusions?: ExcludedMenu[] }[]
): ExclusionsByVoter {
    return Object.fromEntries(
        list.map(d => [String(d.userId), d.exclusions ?? []])
    )
}
