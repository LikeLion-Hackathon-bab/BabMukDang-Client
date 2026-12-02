import { isValidPoint } from './kakaoMapLinks'

// 조율방 장소 단계 지도의 첫 중심을 정한다(C-MAP3).
// 순서: 공고 만날 장소(글자를 카카오 장소·주소 검색으로 좌표로) → 이미 추가된 후보 장소
//      → 현재 위치(이미 허용된 경우만, 권한 창은 띄우지 않음) → 기본값(서울시청).

export type LatLng = { lat: number; lng: number }
export type CenterSource = 'place' | 'candidate' | 'current' | 'default'

export const DEFAULT_MAP_CENTER: LatLng = { lat: 37.5665, lng: 126.978 }
// 한 단계를 이만큼 넘게 기다리지 않고 다음 순서로 넘어간다.
export const CENTER_STEP_TIMEOUT_MS = 3000

export interface CenterInputs {
    placeText?: string | null
    /** 검색이 끝난 뒤 읽는다(그 사이 들어온 후보도 쓰려고) */
    candidates: () => { lat: number; lng: number }[]
    searchPlace: (query: string) => Promise<LatLng | null>
    grantedPosition: () => Promise<LatLng | null>
    timeoutMs?: number
}

const withTimeout = <T>(p: Promise<T>, ms: number, fallback: T) =>
    new Promise<T>(resolve => {
        const t = setTimeout(() => resolve(fallback), ms)
        p.then(
            v => {
                clearTimeout(t)
                resolve(v)
            },
            () => {
                clearTimeout(t)
                resolve(fallback)
            }
        )
    })

const valid = (p: LatLng | null | undefined): p is LatLng =>
    !!p && isValidPoint(p.lat, p.lng)

export async function resolveRoomMapCenter({
    placeText,
    candidates,
    searchPlace,
    grantedPosition,
    timeoutMs = CENTER_STEP_TIMEOUT_MS
}: CenterInputs): Promise<{ center: LatLng; source: CenterSource }> {
    const query = placeText?.trim()
    if (query) {
        const found = await withTimeout(searchPlace(query), timeoutMs, null)
        if (valid(found)) return { center: found, source: 'place' }
    }
    const first = candidates().find(c => valid(c))
    if (first)
        return {
            center: { lat: first.lat, lng: first.lng },
            source: 'candidate'
        }
    const here = await withTimeout(grantedPosition(), timeoutMs, null)
    if (valid(here)) return { center: here, source: 'current' }
    return { center: DEFAULT_MAP_CENTER, source: 'default' }
}

// 같은 글자는 다시 검색하지 않는다(단계를 오가도 무료 호출 한도를 아낀다).
const placeCache = new Map<string, LatLng | null>()

interface KakaoServices {
    Places: new () => {
        keywordSearch: (
            q: string,
            cb: (data: { x: string; y: string }[], status: string) => void
        ) => void
    }
    Geocoder: new () => {
        addressSearch: (
            q: string,
            cb: (data: { x: string; y: string }[], status: string) => void
        ) => void
    }
    Status: { OK: string }
}

const firstPoint = (data: { x: string; y: string }[] | undefined) => {
    const d = data?.[0]
    if (!d) return null
    const p = { lat: Number(d.y), lng: Number(d.x) }
    return valid(p) ? p : null
}

/** 장소 이름(공릉역, 강남역 등)으로 먼저 찾고, 없으면 주소로 찾는다. */
export function kakaoPlaceSearcher(services: KakaoServices | undefined) {
    return (query: string): Promise<LatLng | null> => {
        if (placeCache.has(query))
            return Promise.resolve(placeCache.get(query) ?? null)
        if (!services?.Places) return Promise.resolve(null)
        return new Promise<LatLng | null>(resolve => {
            new services.Places().keywordSearch(query, (data, status) => {
                const hit =
                    status === services.Status.OK ? firstPoint(data) : null
                if (hit || !services.Geocoder) {
                    placeCache.set(query, hit)
                    resolve(hit)
                    return
                }
                new services.Geocoder().addressSearch(query, (d2, s2) => {
                    const byAddress =
                        s2 === services.Status.OK ? firstPoint(d2) : null
                    placeCache.set(query, byAddress)
                    resolve(byAddress)
                })
            })
        })
    }
}

/** 위치 권한이 이미 허용된 경우에만 현재 위치를 읽는다. 권한 창은 띄우지 않는다. */
export async function grantedBrowserPosition(): Promise<LatLng | null> {
    if (typeof navigator === 'undefined') return null
    if (!navigator.geolocation || !navigator.permissions?.query) return null
    const status = await navigator.permissions.query({
        name: 'geolocation' as PermissionName
    })
    if (status.state !== 'granted') return null
    return new Promise(resolve =>
        navigator.geolocation.getCurrentPosition(
            p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
            () => resolve(null),
            { maximumAge: 10 * 60 * 1000, timeout: CENTER_STEP_TIMEOUT_MS }
        )
    )
}

export type LocateError = 'unsupported' | 'denied' | 'failed'

/** '현재 위치' 버튼: 누를 때만 권한을 묻는다. */
export function locateOnce(): Promise<LatLng> {
    return new Promise((resolve, reject) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
            reject('unsupported' satisfies LocateError)
            return
        }
        navigator.geolocation.getCurrentPosition(
            p => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
            err =>
                reject(
                    (err?.code === 1
                        ? 'denied'
                        : 'failed') satisfies LocateError
                ),
            { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
        )
    })
}

export function locateErrorMessage(reason: LocateError): string {
    if (reason === 'denied')
        return '위치 권한이 꺼져 있어요. 브라우저 설정에서 위치 접근을 허용해 주세요.'
    if (reason === 'unsupported')
        return '이 브라우저에서는 현재 위치를 쓸 수 없어요.'
    return '현재 위치를 찾지 못했어요. 잠시 후 다시 시도해 주세요.'
}
