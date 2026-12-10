// 장소 참조(C-KP1). 카카오 로컬 API 결과(이름·주소·좌표·전화·분류)는 서버에 저장하지 않는다.
// 카카오가 저장해도 된다고 한 값은 장소 ID 와 장소 페이지 주소(place_url)뿐이다(데브톡 151271·151647·151727).
// 그래서 서버에는 다시 찾을 조건(검색어·기준점·분류)만 두고, 화면이 그때그때 카카오에 다시 검색해
// 장소 ID 가 같은 결과로 이름·지도를 보인다. 결과는 화면이 열려 있는 동안 메모리에만 둔다.

export interface PlaceRef {
    placeId?: string
    placeUrl?: string
    /** 다시 찾을 검색어. 사용자가 친 말, 메뉴 이름, 공고에 쓴 장소 */
    query?: string
    /** 검색 기준점. 다른 장소 참조나 사용자가 정한 점 */
    near?: PlaceRef
    /** 카카오 분류 그룹(FD6 음식점 등) */
    group?: string
    /** 사용자가 정한 점만(지도 클릭, 지도 가운데). 카카오 좌표는 넣지 않는다 */
    lat?: number
    lng?: number
}

export type PointRef = PlaceRef & { lat: number; lng: number }

/** 카카오 검색 결과 한 건(쓰는 값만) */
export interface KakaoPlaceDoc {
    id: string
    place_name: string
    x: string
    y: string
    address_name?: string
    road_address_name?: string
    category_name?: string
    category_group_code?: string
    place_url?: string
    phone?: string
    distance?: string
}

/** 다시 찾은 장소. 이번 화면에서만 쓴다 */
export interface ResolvedPlace {
    lat: number
    lng: number
    /** 카카오 이름(사용자가 정한 점이면 없음) */
    name?: string
    address?: string
    categoryName?: string
    phone?: string
    placeUrl?: string
    doc?: KakaoPlaceDoc
}

const finite = (v: unknown): v is number =>
    typeof v === 'number' && Number.isFinite(v)

export const isPoint = (ref: PlaceRef | null | undefined): ref is PointRef =>
    !!ref && finite(ref.lat) && finite(ref.lng)

export const kakaoPlaceUrl = (placeId: string) =>
    `https://place.map.kakao.com/${placeId}`

// 카카오 장소 페이지 주소만 링크로 연다(PW-05). 서버가 준 placeUrl 은 조율방 참가자가 API 로 아무 주소나
// 넣을 수 있어, 검사하지 않으면 '카카오맵에서 최신 정보 확인' 이라는 이름으로 다른 사이트가 열린다.
const KAKAO_PLACE_URL =
    /^https?:\/\/(?:m\.)?place\.map\.kakao\.com\/(\d{1,20})\/?$/

/**
 * 카카오 장소 페이지 주소면 https 로 고쳐 돌려주고, 아니면 null.
 * placeId 를 주면 주소 속 번호가 같을 때만 받는다.
 */
export function safeKakaoPlaceUrl(
    url: unknown,
    placeId?: string
): string | null {
    if (typeof url !== 'string') return null
    const m = KAKAO_PLACE_URL.exec(url.trim())
    if (!m) return null
    if (placeId && m[1] !== placeId) return null
    return kakaoPlaceUrl(m[1])
}

/** 카카오 장소 페이지(앱이 있으면 앱으로). ID 가 없으면 검색어로 찾는 링크 */
export function placeLinkOf(ref: PlaceRef | null | undefined): string | null {
    if (!ref) return null
    if (ref.placeId)
        return (
            safeKakaoPlaceUrl(ref.placeUrl, ref.placeId) ??
            kakaoPlaceUrl(ref.placeId)
        )
    if (isPoint(ref))
        return `https://map.kakao.com/link/map/${encodeURIComponent('고른 위치')},${ref.lat},${ref.lng}`
    if (ref.query)
        return `https://map.kakao.com/link/search/${encodeURIComponent(ref.query)}`
    return null
}

/**
 * 사용자의 현재 위치·지도 가운데처럼 사람 위치가 드러날 수 있는 점은 소수 셋째 자리(약 100m)로 줄여 보낸다.
 * 검색 기준점으로만 쓰므로 이 정도면 같은 결과가 나온다.
 */
export const roundedPoint = (lat: number, lng: number): PointRef => ({
    lat: Math.round(lat * 1000) / 1000,
    lng: Math.round(lng * 1000) / 1000
})

/** 검색 결과를 고를 때 보낼 참조. 이름·주소·좌표는 넣지 않는다 */
export function refFromDoc(
    doc: Pick<KakaoPlaceDoc, 'id' | 'place_url' | 'category_group_code'>,
    query: string,
    near?: PlaceRef
): PlaceRef {
    // 서버는 검색어를 100자까지 받는다
    const ref: PlaceRef = {
        query: query.trim().replace(/\s+/g, ' ').slice(0, 100)
    }
    const id = String(doc.id ?? '')
    if (/^\d{1,20}$/.test(id)) {
        ref.placeId = id
        const m = /^https?:\/\/place\.map\.kakao\.com\/(\d{1,20})$/.exec(
            doc.place_url ?? ''
        )
        ref.placeUrl = m && m[1] === id ? doc.place_url : kakaoPlaceUrl(id)
    }
    if (doc.category_group_code && /^[A-Z]{2}\d$/.test(doc.category_group_code))
        ref.group = doc.category_group_code
    if (near) ref.near = near
    return ref
}

/** 서버·화면에서 받은 값을 참조로 고친다. 모르는 칸은 버린다 */
export function parsePlaceRef(raw: unknown, depth = 1): PlaceRef | undefined {
    if (!raw || typeof raw !== 'object' || depth > 3) return undefined
    const r = raw as Record<string, unknown>
    if (finite(r.lat) && finite(r.lng)) return { lat: r.lat, lng: r.lng }
    const query = typeof r.query === 'string' ? r.query.trim() : ''
    if (!query) return undefined
    const out: PlaceRef = { query }
    const id = typeof r.placeId === 'number' ? String(r.placeId) : r.placeId
    if (typeof id === 'string' && /^\d{1,20}$/.test(id)) {
        out.placeId = id
        // 카카오 장소 페이지가 아니거나 번호가 다르면 버리고 장소 ID 로 다시 만든다(PW-05)
        out.placeUrl = safeKakaoPlaceUrl(r.placeUrl, id) ?? kakaoPlaceUrl(id)
    }
    if (typeof r.group === 'string') out.group = r.group
    const near = parsePlaceRef(r.near, depth + 1)
    if (near) out.near = near
    return out
}

export const refKey = (ref: PlaceRef) => JSON.stringify(ref)

// ---- 다시 찾기 ----

/** 카카오 지도 SDK services 중 쓰는 것만 */
export interface KakaoServicesLike {
    Places: new () => {
        keywordSearch: (
            q: string,
            cb: (
                data: KakaoPlaceDoc[],
                status: string,
                pagination?: { hasNextPage?: boolean }
            ) => void,
            options?: Record<string, unknown>
        ) => void
    }
    Geocoder?: new () => {
        addressSearch: (
            q: string,
            cb: (
                data: { x: string; y: string; address_name?: string }[],
                status: string
            ) => void
        ) => void
        coord2Address?: (
            lng: number,
            lat: number,
            cb: (
                data: {
                    address?: { address_name?: string }
                    road_address?: { address_name?: string } | null
                }[],
                status: string
            ) => void
        ) => void
    }
    Status: { OK: string; ZERO_RESULT?: string; ERROR?: string }
    SortBy?: { DISTANCE?: unknown; ACCURACY?: unknown }
}
export interface KakaoLike {
    maps: {
        services: KakaoServicesLike
        LatLng: new (lat: number, lng: number) => unknown
    }
}

export class PlaceSearchError extends Error {}

/** 기준점 근처 정확도순 검색의 반경(미터). 카카오 최대값 20km */
export const PLACE_SEARCH_RADIUS_M = 20000

/** 장소 검색 결과가 없을 때 안내. 반경 안에서만 찾았으면 반경을 같이 알린다(C-PS3).
 * 반경 숫자를 글자로 따로 적지 않고 위 상수에서 만든다(반경을 바꾸면 안내도 같이 바뀐다) */
export function placeSearchEmptyMessage(
    withinRadius: boolean,
    radiusM: number = PLACE_SEARCH_RADIUS_M
): string {
    if (!withinRadius) return '검색 결과가 없어요.'
    return `근처 ${radiusM / 1000}km 안에 검색 결과가 없어요.`
}

/** 검색 결과를 몇 쪽까지 보는가(한 쪽 15개, 카카오는 45개까지 준다) */
const MAX_PAGES = 3
/** 같은 참조는 이 시간 안에는 다시 찾지 않는다(화면이 열려 있는 동안만) */
export const RESOLVE_MEMO_MS = 10 * 60 * 1000

export interface SearchOptions {
    center?: { lat: number; lng: number }
    radius?: number
    group?: string
    page?: number
    /** 'accuracy' 면 기준점이 있어도 정확도순(반경 안에서) */
    sort?: 'accuracy'
}

/** 다시 찾기 성공·실패 수. 실패율을 남기는 데 쓴다 */
export const resolveStats = { tried: 0, missing: 0, failed: 0 }

function logRate(kind: 'missing' | 'failed') {
    const { tried, missing, failed } = resolveStats
    // 운영 화면에서 개발자 도구로 볼 수 있게만 남긴다(외부로 보내지 않는다)
    console.info(
        `[place-ref] ${kind} · tried ${tried} · missing ${missing} (${Math.round((missing / Math.max(1, tried)) * 100)}%) · failed ${failed}`
    )
}

export function createPlaceResolver(kakao: KakaoLike, now = () => Date.now()) {
    const services = kakao.maps.services
    const memo = new Map<string, { at: number; value: Promise<unknown> }>()

    function once<T>(key: string, run: () => Promise<T>): Promise<T> {
        const hit = memo.get(key)
        if (hit && now() - hit.at < RESOLVE_MEMO_MS)
            return hit.value as Promise<T>
        const value = run()
        memo.set(key, { at: now(), value })
        // 실패는 기억하지 않는다(다음에 다시 해 본다)
        value.catch(() => memo.delete(key))
        return value
    }

    function keyword(
        query: string,
        o: SearchOptions = {}
    ): Promise<{ documents: KakaoPlaceDoc[]; isEnd: boolean }> {
        const options: Record<string, unknown> = { size: 15 }
        if (o.page && o.page > 1) options.page = o.page
        if (o.group) options.category_group_code = o.group
        if (o.center) {
            options.location = new kakao.maps.LatLng(o.center.lat, o.center.lng)
            if (o.radius) options.radius = o.radius
            if (
                o.sort !== 'accuracy' &&
                services.SortBy?.DISTANCE !== undefined
            )
                options.sort = services.SortBy.DISTANCE
        }
        const key = `k|${query}|${JSON.stringify({ ...o })}`
        return once(
            key,
            () =>
                new Promise((resolve, reject) => {
                    new services.Places().keywordSearch(
                        query,
                        (data, status, pagination) => {
                            if (status === services.Status.OK)
                                resolve({
                                    documents: Array.isArray(data) ? data : [],
                                    isEnd: !pagination?.hasNextPage
                                })
                            else if (
                                status ===
                                (services.Status.ZERO_RESULT ?? 'ZERO_RESULT')
                            )
                                resolve({ documents: [], isEnd: true })
                            else reject(new PlaceSearchError(String(status)))
                        },
                        options
                    )
                })
        )
    }

    function address(query: string): Promise<ResolvedPlace | undefined> {
        const Geocoder = services.Geocoder
        if (!Geocoder) return Promise.resolve(undefined)
        return once(
            `a|${query}`,
            () =>
                new Promise((resolve, reject) => {
                    new Geocoder().addressSearch(query, (data, status) => {
                        if (status === services.Status.OK) {
                            const d = data?.[0]
                            const lat = Number(d?.y)
                            const lng = Number(d?.x)
                            resolve(
                                d && finite(lat) && finite(lng)
                                    ? { lat, lng, address: d.address_name }
                                    : undefined
                            )
                        } else if (
                            status ===
                            (services.Status.ZERO_RESULT ?? 'ZERO_RESULT')
                        )
                            resolve(undefined)
                        else reject(new PlaceSearchError(String(status)))
                    })
                })
        )
    }

    /** 사용자가 정한 점의 주소(보이기만 하고 저장하지 않는다) */
    function pointAddress(
        lat: number,
        lng: number
    ): Promise<string | undefined> {
        const Geocoder = services.Geocoder
        const geocoder = Geocoder ? new Geocoder() : undefined
        if (!geocoder?.coord2Address) return Promise.resolve(undefined)
        return once(
            `p|${lat},${lng}`,
            () =>
                new Promise(resolve => {
                    geocoder.coord2Address!(lng, lat, (data, status) => {
                        const d =
                            status === services.Status.OK
                                ? data?.[0]
                                : undefined
                        resolve(
                            d?.road_address?.address_name ||
                                d?.address?.address_name ||
                                undefined
                        )
                    })
                })
        )
    }

    /**
     * 참조를 다시 찾는다. 점이면 그 점, 아니면 검색어로 찾아 장소 ID 가 같은 결과.
     * ID 가 없는 참조(공고 장소 글자)는 첫 결과, 그래도 없으면 주소 검색.
     * 못 찾으면 undefined. 카카오 호출이 실패하면 throw.
     */
    async function resolve(
        ref: PlaceRef | null | undefined
    ): Promise<ResolvedPlace | undefined> {
        if (!ref) return undefined
        if (isPoint(ref)) {
            const addr = await pointAddress(ref.lat, ref.lng).catch(
                () => undefined
            )
            return { lat: ref.lat, lng: ref.lng, address: addr }
        }
        if (!ref.query) return undefined
        return once(`r|${refKey(ref)}`, async () => {
            resolveStats.tried++
            try {
                const found = await find(ref)
                if (!found) {
                    resolveStats.missing++
                    logRate('missing')
                }
                return found
            } catch (e) {
                resolveStats.failed++
                logRate('failed')
                throw e
            }
        })
    }

    async function find(ref: PlaceRef): Promise<ResolvedPlace | undefined> {
        const base = ref.near
            ? await resolve(ref.near).catch(() => undefined)
            : undefined
        const center = base ? { lat: base.lat, lng: base.lng } : undefined
        // 기준점 가까운 순으로 먼저 찾고, placeId 가 거기 없으면 같은 기준점 반경 안 정확도순으로 한 번 더 본다.
        // 가까운 순 45개를 주소에 걸린 가게들이 채우면 고른 곳(예: 역삼역)이 빠질 수 있다(C-PS1).
        // 반경을 둬서 흔한 이름(스타벅스 등)이 먼 지점으로 바뀌지 않게 한다(C-PS2)
        const tries: SearchOptions[] =
            center && ref.placeId
                ? [
                      { center },
                      {
                          center,
                          radius: PLACE_SEARCH_RADIUS_M,
                          sort: 'accuracy'
                      }
                  ]
                : [{ center }]
        for (const t of tries) {
            for (let page = 1; page <= MAX_PAGES; page++) {
                const { documents, isEnd } = await keyword(ref.query!, {
                    ...t,
                    page,
                    group: ref.group
                })
                const doc = ref.placeId
                    ? documents.find(d => String(d.id) === ref.placeId)
                    : documents[0]
                if (doc) return fromDoc(doc)
                if (!ref.placeId || isEnd) break
            }
        }
        if (ref.placeId) return undefined
        return address(ref.query!)
    }

    /**
     * 참조로 후보 목록을 다시 찾는다(식당 단계). ids 순서대로, 못 찾은 것은 빠진다.
     */
    async function search(
        ref: PlaceRef & { radius?: number },
        ids?: string[]
    ): Promise<KakaoPlaceDoc[]> {
        if (!ref.query) return []
        const base = ref.near
            ? await resolve(ref.near).catch(() => undefined)
            : undefined
        const center = base ? { lat: base.lat, lng: base.lng } : undefined
        const all: KakaoPlaceDoc[] = []
        for (let page = 1; page <= MAX_PAGES; page++) {
            const { documents, isEnd } = await keyword(ref.query, {
                center,
                radius: center ? ref.radius : undefined,
                page,
                group: ref.group
            })
            all.push(...documents)
            if (ids && ids.every(id => all.some(d => String(d.id) === id)))
                break
            if (!ids && page === 1) break
            if (isEnd) break
        }
        if (!ids) return all
        const byId = new Map(all.map(d => [String(d.id), d]))
        return ids
            .map(id => byId.get(id))
            .filter((d): d is KakaoPlaceDoc => !!d)
    }

    return { resolve, search, keyword, pointAddress }
}

export type PlaceResolver = ReturnType<typeof createPlaceResolver>

export function fromDoc(doc: KakaoPlaceDoc): ResolvedPlace | undefined {
    const lat = Number(doc.y)
    const lng = Number(doc.x)
    if (!finite(lat) || !finite(lng)) return undefined
    return {
        lat,
        lng,
        name: doc.place_name,
        address: doc.road_address_name || doc.address_name || undefined,
        categoryName: doc.category_name,
        phone: doc.phone,
        placeUrl: doc.place_url,
        doc
    }
}

let shared: { kakao: unknown; resolver: PlaceResolver } | null = null
/** 한 화면 안에서 같은 해석기를 쓴다(같은 요청을 묶고 결과를 기억한다) */
export function sharedPlaceResolver(kakao: KakaoLike): PlaceResolver {
    if (!shared || shared.kakao !== kakao)
        shared = { kakao, resolver: createPlaceResolver(kakao) }
    return shared.resolver
}
