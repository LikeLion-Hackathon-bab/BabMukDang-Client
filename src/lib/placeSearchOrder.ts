/**
 * 가까운 순 장소 검색 결과에서 이름에 검색어가 든 곳을 앞으로 올린다(C-PS1).
 *
 * 카카오 키워드 검색은 주소에 걸린 곳도 돌려준다. 강남역 근처에서 "역삼역"을 찾으면
 * 지번 주소가 역삼동인 가까운 가게들이 앞을 채워 정작 역삼역이 목록에 안 보일 수 있다.
 * 이름에 검색어가 든 곳끼리, 나머지끼리는 원래(가까운) 순서를 그대로 둔다.
 */
const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()

export function nameMatchesFirst<T extends { place_name: string }>(
    results: readonly T[],
    query: string
): T[] {
    const q = squash(query)
    if (!q) return [...results]
    const hit: T[] = []
    const rest: T[] = []
    for (const r of results)
        (squash(r.place_name ?? '').includes(q) ? hit : rest).push(r)
    return [...hit, ...rest]
}
