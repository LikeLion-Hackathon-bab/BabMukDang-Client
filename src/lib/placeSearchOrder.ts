/**
 * 조율방 장소 검색 결과 순서(C-PS1).
 *
 * 카카오 키워드 검색을 거리순(DISTANCE)으로 받으면 주소에 걸린 가까운 곳들이 15개를 채운다.
 * 강남역 공고에서 "역삼역"을 찾으면 지번 주소가 역삼동인 가게들만 오고 역삼역은 빠질 수 있다.
 * 그래서 정확도순으로 받고(기준점을 주면 거리도 같이 온다), 여기서
 * 이름에 검색어가 든 곳을 앞에 두고 각 묶음 안은 가까운 순으로 다시 늘어놓는다.
 */
const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()

const meters = (d?: string) => {
    const n = d === undefined || d === '' ? NaN : Number(d)
    return Number.isFinite(n) ? n : Infinity
}

export function nameMatchesFirst<
    T extends { place_name: string; distance?: string }
>(results: readonly T[], query: string): T[] {
    const q = squash(query)
    const byDistance = (list: T[]) =>
        list
            .map((r, i) => ({ r, i, m: meters(r.distance) }))
            .sort((a, b) => a.m - b.m || a.i - b.i)
            .map(x => x.r)
    const hit: T[] = []
    const rest: T[] = []
    for (const r of results)
        (q && squash(r.place_name ?? '').includes(q) ? hit : rest).push(r)
    return [...byDistance(hit), ...byDistance(rest)]
}
