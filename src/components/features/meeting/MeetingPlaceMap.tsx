import { useEffect, useRef, useState } from 'react'

import { useKakaoMap } from '@/hooks/useKakaoMap'
import {
    isValidPoint,
    kakaoMapRouteUrl,
    kakaoMapSearchUrl,
    kakaoMapViewUrl,
    pickExactPlace,
    type FoundPlace,
    type PlaceDoc
} from '@/lib/kakaoMapLinks'
import type { MeetingRestaurantPlace } from '@/apis/meeting'

type Lookup =
    | { state: 'loading' }
    | { state: 'found'; place: FoundPlace }
    | { state: 'none' }

// 좌표를 저장하기 전에 확정된 밥약은 식당 이름으로 한 번 찾는다(pickExactPlace).
// 결과는 화면을 오가도 다시 찾지 않게 기억한다.
const nameCache = new Map<string, FoundPlace | null>()

// 밥약 상세의 약속 장소 지도(8번). 상세 화면은 굴리는 화면이라 지도는 움직이지 않게 두고,
// 크게 보기·길찾기는 카카오맵으로 넘긴다.
export function MeetingPlaceMap({
    restaurant,
    place,
    isPast
}: {
    restaurant: string
    // 확정할 때 저장한 식당 위치. 옛 밥약에는 없다
    place?: MeetingRestaurantPlace | null
    // 지난 약속이면 길찾기를 내지 않는다
    isPast: boolean
}) {
    const { isLoaded, error, kakao, createMap, createPlaces } = useKakaoMap()
    const stored =
        place && isValidPoint(place.lat, place.lng)
            ? {
                  name: restaurant,
                  lat: place.lat,
                  lng: place.lng,
                  address: place.address || undefined
              }
            : null
    const [lookup, setLookup] = useState<Lookup>(() => {
        if (stored) return { state: 'found', place: stored }
        const cached = nameCache.get(restaurant.trim())
        if (cached === undefined) return { state: 'loading' }
        return cached ? { state: 'found', place: cached } : { state: 'none' }
    })
    const storedKey = stored ? `${stored.lat}:${stored.lng}` : ''

    useEffect(() => {
        if (stored) {
            setLookup({ state: 'found', place: stored })
            return
        }
        const name = restaurant.trim()
        if (!name) {
            setLookup({ state: 'none' })
            return
        }
        const cached = nameCache.get(name)
        if (cached !== undefined) {
            setLookup(
                cached ? { state: 'found', place: cached } : { state: 'none' }
            )
            return
        }
        if (error) {
            setLookup({ state: 'none' })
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
                setLookup(
                    found ? { state: 'found', place: found } : { state: 'none' }
                )
            },
            { category_group_code: 'FD6' }
        )
        return () => {
            active = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [restaurant, storedKey, isLoaded, kakao, error, createPlaces])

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
                        : kakaoMapSearchUrl(restaurant)
                }
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-12 bg-gray-1 text-body2-semibold text-gray-7 flex min-h-44 items-center justify-center px-16">
                카카오맵에서 {found ? '보기' : '찾기'}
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
