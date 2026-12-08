import { useEffect, useRef, useState } from 'react'

import { useKakaoMap } from '@/hooks/useKakaoMap'
import {
    kakaoMapRouteUrl,
    kakaoMapSearchUrl,
    kakaoMapViewUrl,
    pickExactPlace,
    type FoundPlace,
    type PlaceDoc
} from '@/lib/kakaoMapLinks'
import type { MeetingPlace } from '@/apis/meeting'
import { useResolvedPlace } from '@/hooks/useResolvedPlace'
import { parsePlaceRef, placeLinkOf, safeKakaoPlaceUrl } from '@/lib/placeRef'

type Lookup =
    | { state: 'loading' }
    | { state: 'found'; place: FoundPlace }
    | { state: 'none' }

// 확정 밥약은 장소 참조로 카카오에서 다시 찾는다(C-KP1). 참조가 없는 옛 밥약은 식당 이름으로 한 번 찾는다(pickExactPlace).
// 결과는 화면을 오가도 다시 찾지 않게 기억한다.
const nameCache = new Map<string, FoundPlace | null>()
const CLEANED_PLACEHOLDER = '약속 식당'

// 밥약 상세의 약속 장소 지도(8번). 상세 화면은 굴리는 화면이라 지도는 움직이지 않게 두고,
// 크게 보기·길찾기는 카카오맵으로 넘긴다.
export function MeetingPlaceMap({
    restaurant,
    place,
    isPast
}: {
    restaurant: string
    // 확정할 때 저장한 장소 참조. 옛 밥약에는 없다
    place?: MeetingPlace | null
    // 지난 약속이면 길찾기를 내지 않는다
    isPast: boolean
}) {
    const { isLoaded, error, kakao, createMap, createPlaces } = useKakaoMap()
    const ref = parsePlaceRef(place?.restaurantRef)
    const resolved = useResolvedPlace(ref)
    const [byName, setByName] = useState<Lookup>(() => {
        const cached = nameCache.get(restaurant.trim())
        if (cached === undefined) return { state: 'loading' }
        return cached ? { state: 'found', place: cached } : { state: 'none' }
    })
    // 참조가 있으면 그 결과, 없으면(옛 밥약) 이름 검색 결과
    const lookup: Lookup = ref
        ? resolved.status === 'found' && resolved.place
            ? {
                  state: 'found',
                  place: {
                      name: resolved.place.name || restaurant,
                      lat: resolved.place.lat,
                      lng: resolved.place.lng,
                      address: resolved.place.address
                  }
              }
            : resolved.status === 'missing' || resolved.status === 'error'
              ? { state: 'none' }
              : { state: 'loading' }
        : byName
    // 못 찾았을 때 열 카카오 장소 페이지(저장해도 되는 값)
    // 카카오 장소 페이지 주소만 링크로 쓴다(PW-05)
    const latestUrl = safeKakaoPlaceUrl(place?.placeUrl) ?? placeLinkOf(ref)

    useEffect(() => {
        if (ref) return
        const name = restaurant.trim()
        // 옛 데이터 정리 때 넣은 대체 글자는 식당 이름이 아니라 찾지 않는다(장소 페이지 링크만)
        if (!name || name === CLEANED_PLACEHOLDER) {
            setByName({ state: 'none' })
            return
        }
        const cached = nameCache.get(name)
        if (cached !== undefined) {
            setByName(
                cached ? { state: 'found', place: cached } : { state: 'none' }
            )
            return
        }
        if (error) {
            setByName({ state: 'none' })
            return
        }
        if (!isLoaded || !kakao) return
        const places = createPlaces()
        if (!places) return
        let active = true
        places.keywordSearch(
            name,
            (docs: PlaceDoc[], status: string) => {
                if (!active) return
                const found =
                    status === kakao.maps.services.Status.OK
                        ? pickExactPlace(name, docs)
                        : null
                // 검색이 실패(ERROR)한 경우는 기억하지 않고 다음에 다시 찾는다
                if (status !== kakao.maps.services.Status.ERROR)
                    nameCache.set(name, found)
                setByName(
                    found ? { state: 'found', place: found } : { state: 'none' }
                )
            },
            { category_group_code: 'FD6' }
        )
        return () => {
            active = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [restaurant, !!ref, isLoaded, kakao, error, createPlaces])

    const containerRef = useRef<HTMLDivElement>(null)
    const found = lookup.state === 'found' ? lookup.place : null
    const foundKey = found ? `${found.lat}:${found.lng}:${found.name}` : ''
    useEffect(() => {
        if (!found || !isLoaded || !kakao || !containerRef.current) return
        const container = containerRef.current
        const map = createMap(container, {
            center: { lat: found.lat, lng: found.lng },
            level: 3
        })
        if (!map) return
        map.setDraggable(false)
        map.setZoomable(false)
        const pin = document.createElement('div')
        pin.className = 'flex flex-col items-center'
        const label = document.createElement('span')
        label.className =
            'shadow-drop-1 text-caption-medium max-w-[200px] truncate rounded-full bg-white px-8 py-4 text-black'
        label.textContent = found.name
        const dot = document.createElement('span')
        dot.className =
            'bg-primary-main mt-4 block size-16 rounded-full border-2 border-white shadow-drop-1'
        pin.append(label, dot)
        const overlay = new kakao.maps.CustomOverlay({
            position: new kakao.maps.LatLng(found.lat, found.lng),
            content: pin,
            yAnchor: 1
        })
        overlay.setMap(map)
        return () => {
            overlay.setMap(null)
            container.replaceChildren()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [foundKey, isLoaded, kakao, createMap])

    // 키가 없거나 SDK 를 못 받으면 지도 대신 찾기 링크만 둔다
    if (lookup.state === 'loading' && !error)
        return (
            <div
                aria-hidden="true"
                className="rounded-12 bg-gray-2 h-160 animate-pulse"
            />
        )

    if (!found || error)
        return (
            <a
                href={
                    found
                        ? kakaoMapViewUrl(found)
                        : latestUrl || kakaoMapSearchUrl(restaurant)
                }
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-12 bg-gray-1 text-body2-semibold text-gray-7 flex min-h-44 items-center justify-center px-16">
                {found
                    ? '카카오맵에서 보기'
                    : latestUrl
                      ? '카카오맵에서 최신 정보 확인'
                      : '카카오맵에서 찾기'}
            </a>
        )

    const viewUrl = kakaoMapViewUrl(found)
    return (
        <div className="flex flex-col gap-8">
            <div className="rounded-12 bg-gray-2 relative isolate h-160 overflow-hidden">
                <div
                    ref={containerRef}
                    role="img"
                    aria-label={`${found.name} 위치 지도`}
                    className="h-full w-full"
                />
                {/* 지도를 누르면 카카오맵에서 크게 본다. 같은 링크가 아래 버튼에도 있어 낭독기에서는 숨긴다 */}
                <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={-1}
                    aria-hidden="true"
                    className="absolute inset-0 z-10"
                />
            </div>
            {found.address && (
                <p className="text-caption-medium text-gray-5 break-keep">
                    {found.address}
                </p>
            )}
            <div className="flex gap-8">
                <a
                    href={viewUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-12 bg-gray-1 text-body2-semibold text-gray-7 flex min-h-44 flex-1 items-center justify-center">
                    카카오맵에서 보기
                </a>
                {!isPast && (
                    <a
                        href={kakaoMapRouteUrl(found)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-12 bg-gray-1 text-body2-semibold text-gray-7 flex min-h-44 flex-1 items-center justify-center">
                        길찾기
                    </a>
                )}
            </div>
        </div>
    )
}
