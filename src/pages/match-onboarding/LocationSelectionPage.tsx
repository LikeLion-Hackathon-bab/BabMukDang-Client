import { useCallback, useState, useEffect, useRef } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { KakaoMap, LocationCadidateItem, SearchInput } from '@/components'
import { useKakaoMap } from '@/hooks'
import { LocateFixed } from 'lucide-react'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'
import {
    grantedBrowserPosition,
    kakaoPlaceSearcher,
    locateErrorMessage,
    locateOnce,
    resolveRoomMapCenter,
    type CenterSource,
    type LatLng,
    type LocateError
} from '@/lib/roomMapCenter'
import { formatDistance } from '@/components/features/home/post/useViewerPosition'

interface LocationCandidateDto {
    placeName: string
    lat: number
    lng: number
    address?: string
    // 식당·카페면 서버가 식당 종류를 정해 메뉴판·식당 고르기에 쓴다. 서버는 분류 원문을 저장하지 않는다
    placeId?: string
    placeUrl?: string
    categoryName?: string
    categoryGroupCode?: string
}

interface PlaceResult {
    id: string
    place_name: string
    address_name: string
    road_address_name: string
    category_name?: string
    category_group_code?: string
    place_url?: string
    x: string
    y: string
    // 기준 좌표를 주고 찾으면 그 점에서의 거리(미터, 문자열)가 온다
    distance?: string
}

interface LocationOption extends LocationCandidateDto {
    id: string
    isSelected: boolean
}

export function LocationSelectionPage() {
    const { socket, initialState, withSeq, locationInitial } = useSocket()

    const [locationOptions, setLocationOptions] = useState<LocationOption[]>([])
    const optionsRef = useRef(locationOptions)
    optionsRef.current = locationOptions
    // KakaoMap이 생성한 kakao.maps.Map 인스턴스를 넣어 준다.
    const mapRef = useRef<{
        panTo: (latlng: unknown) => void
        getCenter?: () => unknown
    } | null>(null)
    // 지도가 만들어진 뒤에 후보 마커를 다시 그리려고 둔다
    const [mapReady, setMapReady] = useState(false)
    const handleMapReady = useCallback(() => setMapReady(true), [])
    const { isLoaded, error: mapError, kakao, createPlaces } = useKakaoMap()
    const panToPoint = useCallback(
        (lat: number, lng: number) => {
            if (!kakao || !mapRef.current) return
            mapRef.current.panTo(new kakao.maps.LatLng(lat, lng))
        },
        [kakao]
    )
    const [searchResults, setSearchResults] = useState<PlaceResult[]>([])
    const [searchMessage, setSearchMessage] = useState('')
    // 검색 결과가 어느 점에서 가까운 순인지(목록 위 한 줄)
    const [searchBase, setSearchBase] = useState('')

    // 지도 첫 중심(C-MAP3): 공고 만날 장소 → 후보 → 이미 허용된 현재 위치 → 서울시청
    const [start, setStart] = useState<{
        center: LatLng
        source: CenterSource
    } | null>(null)
    // 방 정보(공고 장소·후보)가 오기 전에 정하면 기본값으로 시작해 버린다.
    // 이 단계의 첫 상태가 오거나 2초가 지나면 정한다.
    const [waitedOut, setWaitedOut] = useState(false)
    useEffect(() => {
        const t = setTimeout(() => setWaitedOut(true), 2000)
        return () => clearTimeout(t)
    }, [])
    const roomReady = initialState?.stage === 'location' || waitedOut
    useEffect(() => {
        if (start || mapError || !isLoaded || !kakao || !roomReady) return
        let active = true
        resolveRoomMapCenter({
            placeText: locationInitial,
            // 첫 상태의 후보는 같은 렌더에서 목록에 들어가기 전이라 직접 본다
            candidates: () =>
                optionsRef.current?.length
                    ? optionsRef.current
                    : initialState?.stage === 'location'
                      ? (initialState.initialState.candidates ?? [])
                      : [],
            searchPlace: kakaoPlaceSearcher(kakao.maps?.services),
            grantedPosition: grantedBrowserPosition
        }).then(result => {
            if (active) setStart(result)
        })
        return () => {
            active = false
        }
    }, [
        start,
        mapError,
        isLoaded,
        kakao,
        locationInitial,
        roomReady,
        initialState
    ])
    const placeName = locationInitial?.trim()

    // '현재 위치' 버튼: 누를 때만 권한을 묻는다. 찾으면 지도를 옮기고 파란 점을 둔다.
    const [locating, setLocating] = useState(false)
    const [locateMessage, setLocateMessage] = useState('')
    const hereDotRef = useRef<{ setMap: (map: unknown) => void } | null>(null)
    const handleLocate = () => {
        if (locating) return
        setLocating(true)
        setLocateMessage('')
        locateOnce()
            .then(pos => {
                const map = mapRef.current
                if (!kakao || !map) return
                const latlng = new kakao.maps.LatLng(pos.lat, pos.lng)
                map.panTo(latlng)
                hereDotRef.current?.setMap(null)
                const dot = document.createElement('span')
                dot.setAttribute('aria-hidden', 'true')
                dot.style.cssText =
                    'display:block;width:16px;height:16px;border-radius:50%;background:#2f80ed;border:3px solid #fff;box-shadow:0 0 0 6px rgba(47,128,237,.25)'
                hereDotRef.current = new kakao.maps.CustomOverlay({
                    position: latlng,
                    content: dot,
                    yAnchor: 0.5,
                    xAnchor: 0.5
                })
                hereDotRef.current?.setMap(map)
            })
            .catch((reason: LocateError) =>
                setLocateMessage(locateErrorMessage(reason))
            )
            .finally(() => setLocating(false))
    }
    useEffect(() => {
        if (!locateMessage) return
        const t = setTimeout(() => setLocateMessage(''), 4000)
        return () => clearTimeout(t)
    }, [locateMessage])
    useEffect(
        () => () => {
            hereDotRef.current?.setMap(null)
        },
        []
    )

    // 장소 검색(F49): 카카오 장소 키워드 검색 결과를 골라 후보로 추가한다.
    const handleSearch = (keyword: string) => {
        const query = keyword.trim()
        if (!query) {
            setSearchResults([])
            setSearchMessage('')
            return
        }
        if (mapError) {
            setSearchMessage(kakaoMapErrorMessage(mapError))
            return
        }
        if (!isLoaded || !kakao) {
            setSearchMessage(
                '지도를 불러오는 중이에요. 잠시 후 다시 검색해 주세요.'
            )
            return
        }
        // 약속 장소를 찾았으면 그 근처부터, 아니면 지금 보이는 지도 가운데부터 가까운 순으로.
        const mapCenter = mapRef.current?.getCenter?.()
        const base =
            start?.source === 'place'
                ? new kakao.maps.LatLng(start.center.lat, start.center.lng)
                : mapCenter
        const baseLabel =
            start?.source === 'place' && placeName
                ? `${placeName}에서 가까운 순`
                : '지도 가운데에서 가까운 순'
        const options =
            base && kakao.maps.services.SortBy
                ? {
                      location: base,
                      sort: kakao.maps.services.SortBy.DISTANCE
                  }
                : undefined
        createPlaces()?.keywordSearch(
            query,
            (data: PlaceResult[], status: string) => {
                if (status === kakao.maps.services.Status.OK) {
                    setSearchResults(data)
                    setSearchBase(options ? baseLabel : '')
                    setSearchMessage('')
                } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
                    setSearchResults([])
                    setSearchMessage('검색 결과가 없어요.')
                } else {
                    setSearchResults([])
                    setSearchMessage(
                        '장소를 검색하지 못했어요. 다시 시도해 주세요.'
                    )
                }
            },
            options
        )
    }

    const handleSelectSearchResult = (place: PlaceResult) => {
        const locationData: LocationCandidateDto = {
            placeName: place.place_name,
            lat: Number(place.y),
            lng: Number(place.x),
            address: place.road_address_name || place.address_name,
            placeId: place.id,
            placeUrl: place.place_url,
            categoryName: place.category_name,
            categoryGroupCode: place.category_group_code
        }
        socket?.emit('add-location-candidate', withSeq(locationData))
        setSearchResults([])
        setSearchMessage('')
        // 고른 곳을 지도에서 바로 보이게 옮긴다
        panToPoint(locationData.lat, locationData.lng)
    }
    useEffect(() => {
        if (initialState && initialState.stage === 'location') {
            setLocationOptions(initialState.initialState.candidates)
        }
    }, [initialState])

    // 후보 갱신 구독: 소켓이 바뀌면(새로고침·토큰 갱신으로 재생성) 새 소켓에 다시 붙이고 이전 핸들러는 뗀다.
    useEffect(() => {
        if (!socket) return
        const handleCandidateAdded = (data: LocationOption[]) => {
            if (Array.isArray(data)) setLocationOptions(data)
        }
        socket.on('location-candidate-added', handleCandidateAdded)
        return () => {
            socket.off('location-candidate-added', handleCandidateAdded)
        }
    }, [socket])

    // 이미 있는 장소를 넣으면 그 후보로 스크롤하고 잠깐 테두리를 보인다(C-RM3)
    const [highlightId, setHighlightId] = useState<string | null>(null)
    const itemRefs = useRef(new Map<string, HTMLDivElement>())
    useEffect(() => {
        if (!socket) return
        const onDuplicate = (data?: { candidateId?: string }) => {
            const id = data?.candidateId
            if (typeof id !== 'string') return
            setHighlightId(id)
            // 이미 있는 후보면 지도도 그 후보로 옮긴다
            const hit = optionsRef.current.find(o => o.id === id)
            if (hit) panToPoint(hit.lat, hit.lng)
            itemRefs.current
                .get(id)
                ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
        }
        socket.on('location-candidate-duplicate', onDuplicate)
        return () => {
            socket.off('location-candidate-duplicate', onDuplicate)
        }
    }, [socket, panToPoint])
    useEffect(() => {
        if (!highlightId) return
        const t = setTimeout(() => setHighlightId(null), 1200)
        return () => clearTimeout(t)
    }, [highlightId])

    // 후보 마커: 목록이 바뀔 때마다 이전 마커를 지우고 다시 그린다(중복 마커 방지).
    const markersRef = useRef<{ setMap: (map: unknown) => void }[]>([])
    useEffect(() => {
        const map = mapRef.current
        if (!isLoaded || !kakao || !map) return
        markersRef.current.forEach(marker => marker.setMap(null))
        markersRef.current = locationOptions.map(location => {
            const marker = new kakao.maps.Marker({
                position: new kakao.maps.LatLng(location.lat, location.lng)
            })
            marker.setMap(map)
            return marker
        })
    }, [locationOptions, isLoaded, kakao, mapReady])
    useEffect(
        () => () => {
            markersRef.current.forEach(marker => marker.setMap(null))
            markersRef.current = []
        },
        []
    )

    // 후보를 누르면 지도를 그 후보로 옮긴다(투표는 다음 단계)
    const handleLocationSelect = (locationId: string) => {
        const hit = locationOptions.find(o => o.id === locationId)
        if (hit) panToPoint(hit.lat, hit.lng)
        // setLocationOptions(prev =>
        //     prev.map(location =>
        //         location.id === locationId
        //             ? { ...location, isSelected: !location.isSelected }
        //             : location
        //     )
        // )
        // setSelectedLocation(locationId)
        // socket?.emit('add-location-candidate', {
        //     candidateId: locationId
        // })
    }

    const handleMapLocationSelect = async (
        lat: number,
        lng: number,
        address: string
    ) => {
        // 지도에서 고른 위치는 이름이 없다. 좌표 대신 주소를 이름으로 쓰고,
        // 주소도 못 찾았으면(빈 주소) '지도에서 고른 위치'라고 쓴다(CE-08)
        const newLocation: LocationOption = {
            id: Date.now().toString(),
            placeName: address || '지도에서 고른 위치',
            address: address,
            isSelected: true,
            lat,
            lng
        }

        // 서버에 위치 데이터 전송
        try {
            const locationData: LocationCandidateDto = {
                lat,
                lng,
                placeName: newLocation.placeName,
                address: newLocation.address
            }

            socket?.emit('add-location-candidate', withSeq(locationData))
            // await locationApi.sendLocationSelection(locationData)
        } catch (error) {
            console.error('위치 데이터 전송 실패:', error)
        }
    }

    return (
        <>
            {/* Map */}
            <div className="relative">
                <div
                    className="w-app pointer-events-none absolute left-0 z-200 -ml-20 h-full select-none"
                    style={{
                        boxShadow:
                            '0 -4px 14px 0 rgba(0, 0, 0, 0.10) inset, 0 4px 14px 0 rgba(0, 0, 0, 0.10) inset'
                    }}></div>
                <div className="absolute top-17 left-0 z-200 w-full">
                    <SearchInput
                        handleSearch={handleSearch}
                        placeholder="장소 검색하기"
                    />
                    {searchMessage && (
                        <p
                            role="status"
                            className="text-caption-medium text-gray-6 rounded-12 mt-6 bg-white px-16 py-8">
                            {searchMessage}
                        </p>
                    )}
                    {searchResults.length > 0 && (
                        <ul
                            aria-label="장소 검색 결과"
                            className="rounded-12 shadow-drop-1 mt-6 max-h-200 overflow-y-auto bg-white">
                            {searchBase && (
                                <li className="text-caption-10 px-16 pt-8 text-gray-500">
                                    {searchBase}
                                </li>
                            )}
                            {searchResults.map(place => (
                                <li key={place.id}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleSelectSearchResult(place)
                                        }
                                        className="flex w-full flex-col items-start px-16 py-10 text-left">
                                        <span className="flex w-full items-baseline justify-between gap-8">
                                            <span className="text-body2-semibold text-black">
                                                {place.place_name}
                                            </span>
                                            {place.distance &&
                                                formatDistance(
                                                    Number(place.distance)
                                                ) && (
                                                    <span className="text-caption-10 shrink-0 text-gray-500">
                                                        {formatDistance(
                                                            Number(
                                                                place.distance
                                                            )
                                                        )}
                                                    </span>
                                                )}
                                        </span>
                                        <span className="text-caption-10 text-gray-500">
                                            {place.road_address_name ||
                                                place.address_name}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
                <KakaoMap
                    ref={mapRef}
                    onLocationSelect={handleMapLocationSelect}
                    center={start ? start.center : null}
                    onMapReady={handleMapReady}
                    height="300px"></KakaoMap>
                {!mapError && (
                    <button
                        type="button"
                        onClick={handleLocate}
                        disabled={locating || !start}
                        aria-label="현재 위치로 이동"
                        aria-busy={locating}
                        className="shadow-drop-1 absolute right-0 bottom-12 z-200 flex size-40 items-center justify-center rounded-full bg-white text-gray-700 disabled:opacity-60">
                        <LocateFixed
                            size={20}
                            className={locating ? 'animate-pulse' : ''}
                            aria-hidden="true"
                        />
                    </button>
                )}
                {locateMessage && (
                    <p
                        role="status"
                        className="text-caption-medium rounded-12 shadow-drop-1 absolute right-48 bottom-12 left-0 z-200 bg-white px-12 py-8 text-gray-700">
                        {locateMessage}
                    </p>
                )}
            </div>

            {/* Location Options */}
            <div className="mt-20 flex flex-col gap-13">
                {locationOptions.map(location => (
                    <div
                        key={location.id}
                        ref={node => {
                            if (node) itemRefs.current.set(location.id, node)
                            else itemRefs.current.delete(location.id)
                        }}
                        data-highlighted={
                            highlightId === location.id ? 'true' : undefined
                        }
                        className={`rounded-12 transition-shadow duration-300 ${
                            highlightId === location.id
                                ? 'ring-primary-main ring-2'
                                : ''
                        }`}>
                        <LocationCadidateItem
                            location={location}
                            onClick={() => handleLocationSelect(location.id)}
                        />
                    </div>
                ))}
            </div>
        </>
    )
}
