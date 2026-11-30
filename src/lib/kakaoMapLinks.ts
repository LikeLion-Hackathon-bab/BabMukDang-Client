// 카카오맵 웹 링크(무료, 키 필요 없음). 앱이 깔려 있으면 휴대폰이 카카오맵 앱으로 넘겨 준다.
// https://apis.map.kakao.com/web/guide/#bigmapurl

export interface MapPoint {
    name: string
    lat: number
    lng: number
}

// 링크 경로에서 쉼표는 이름·좌표 구분자라 이름 안의 쉼표는 공백으로 바꾼다.
const linkName = (name: string) =>
    encodeURIComponent(name.replace(/,/g, ' ').trim() || '약속 장소')

export const isValidPoint = (lat: unknown, lng: unknown) =>
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    // 한국 밖 좌표(0,0 같은 빈 값 포함)는 지도에 올리지 않는다
    lat > 32 &&
    lat < 39.5 &&
    lng > 124 &&
    lng < 132.5

/** 그 위치를 카카오맵에서 크게 본다 */
export const kakaoMapViewUrl = ({ name, lat, lng }: MapPoint) =>
    `https://map.kakao.com/link/map/${linkName(name)},${lat},${lng}`

/** 지금 위치에서 그곳까지 길찾기 */
export const kakaoMapRouteUrl = ({ name, lat, lng }: MapPoint) =>
    `https://map.kakao.com/link/to/${linkName(name)},${lat},${lng}`

/** 좌표를 모를 때 이름으로 찾는다 */
export const kakaoMapSearchUrl = (query: string) =>
    `https://map.kakao.com/link/search/${encodeURIComponent(query.trim())}`

export type FoundPlace = MapPoint & { address?: string }

/** 카카오 장소 검색 결과 한 건(쓰는 값만) */
export interface PlaceDoc {
    place_name?: string
    x?: string
    y?: string
    road_address_name?: string
    address_name?: string
}

/**
 * 식당 이름으로 찾은 결과 중 이름이 똑같은 곳이 딱 하나일 때만 그 위치를 쓴다.
 * 체인점은 다른 지점이 잡히기 쉬워, 같은 이름이 여럿이면 지도를 내지 않는다.
 */
export const pickExactPlace = (
    name: string,
    docs: PlaceDoc[]
): FoundPlace | null => {
    const key = name.trim()
    const same = docs.filter(doc => doc.place_name?.trim() === key)
    if (same.length !== 1) return null
    const lat = Number(same[0].y)
    const lng = Number(same[0].x)
    if (!isValidPoint(lat, lng)) return null
    return {
        name: key,
        lat,
        lng,
        address: same[0].road_address_name || same[0].address_name || undefined
    }
}
