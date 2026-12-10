import { useCallback, useState, useEffect, useRef } from 'react'

import { useSocket, type Candidate } from '@/contexts/SocketContext'
import { useSocketEvent } from '@/hooks/useSocketEvent'
import { KakaoMap, LocationCadidateItem, SearchInput } from '@/components'
import { useKakaoMap, useResolvedPlaces } from '@/hooks'
import {
    isPoint,
    PLACE_SEARCH_RADIUS_M,
    refFromDoc,
    roundedPoint,
    type PlaceRef
} from '@/lib/placeRef'
import { LocateFixed } from 'lucide-react'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'
import { nameMatchesFirst } from '@/lib/placeSearchOrder'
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

// 서버에 보내는 후보(C-KP1). 카카오 이름·주소·좌표는 보내지 않고 다시 찾을 참조만 보낸다.
// 분류는 서버가 식당 종류(메뉴판)를 정하는 데만 쓰고 저장하지 않는다
interface LocationCandidateDto {
    ref: PlaceRef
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

type LocationOption = Candidate

export function LocationSelectionPage() {
    const { socket, initialState, withSeq, locationInitial } = useSocket()

    const [locationOptions, setLocationOptions] = useState<LocationOption[]>([])
    // 후보 위치는 화면이 카카오에서 다시 찾는다(지도 핀·이동에 쓴다)
    const resolvedOptions = useResolvedPlaces(locationOptions.map(o => o.ref))
    const pointOf = (index: number) => {
        const ref = locationOptions[index]?.ref
        if (isPoint(ref)) return { lat: ref.lat, lng: ref.lng }
        return resolvedOptions[index]
    }
    const pointsRef = useRef<{ lat: number; lng: number }[]>([])
    pointsRef.current = locationOptions
        .map((_, i) => pointOf(i))
        .filter((p): p is { lat: number; lng: number } => !!p)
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
            // 다시 찾은 후보 위치와 지도에서 고른 점
            candidates: () => pointsRef.current,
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
        const mapCenter = mapRef.current?.getCenter?.() as
            | { getLat?: () => number; getLng?: () => number }
            | undefined
        const base =
            start?.source === 'place'
                ? new kakao.maps.LatLng(start.center.lat, start.center.lng)
                : mapCenter
        // 고른 결과를 나중에 다시 찾을 수 있게 같은 기준점을 참조에 남긴다.
        // 공고 장소는 그 글자로, 지도 가운데는 소수 셋째 자리로 줄인 점으로(사용자 위치가 드러나지 않게)
        const centerLat = mapCenter?.getLat?.()
        const centerLng = mapCenter?.getLng?.()
        searchNearRef.current =
            start?.source === 'place' && placeName
                ? { query: placeName }
                : typeof centerLat === 'number' && typeof centerLng === 'number'
                  ? roundedPoint(centerLat, centerLng)
                  : undefined
        searchQueryRef.current = query
        const baseLabel =
            start?.source === 'place' && placeName
                ? `${placeName}에서 가까운 순`
                : '지도 가운데에서 가까운 순'
        // 거리순으로 받으면 주소에 걸린 가까운 곳이 목록을 채워 찾는 이름이 빠진다(C-PS1).
        // 정확도순으로 받고 nameMatchesFirst 가 이름 맞는 곳 먼저, 그 안은 가까운 순으로 늘어놓는다.
        // 반경을 둬서 흔한 검색어(국밥 등)가 먼 곳을 보이지 않게 한다(C-PS2)
        const options = base
            ? { location: base, radius: PLACE_SEARCH_RADIUS_M }
            : undefined
        createPlaces()?.keywordSearch(
            query,
            (data: PlaceResult[], status: string) => {
                if (status === kakao.maps.services.Status.OK) {
                    setSearchResults(nameMatchesFirst(data, query))
                    setSearchBase(options ? baseLabel : '')
                    setSearchMessage('')
                } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
                    setSearchResults([])
                    // 반경 안에서만 찾았으면 그렇다고 알려 준다(C-PS3)
                    setSearchMessage(
                        options
                            ? '근처 20km 안에 검색 결과가 없어요.'
                            : '검색 결과가 없어요.'
                    )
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

    const searchQueryRef = useRef('')
    const searchNearRef = useRef<PlaceRef | undefined>(undefined)
    const handleSelectSearchResult = (place: PlaceResult) => {
        const locationData: LocationCandidateDto = {
            ref: refFromDoc(
                place,
                // 사용자가 친 검색어만 남긴다(카카오 이름을 검색어로 쓰지 않는다)
                searchQueryRef.current,
                searchNearRef.current
            ),
            categoryName: place.category_name,
            categoryGroupCode: place.category_group_code
        }
        socket?.emit('add-location-candidate', withSeq(locationData))
        setSearchResults([])
        setSearchMessage('')
        // 고른 곳을 지도에서 바로 보이게 옮긴다(이번 검색 결과라 저장하지 않는다)
        panToPoint(Number(place.y), Number(place.x))
    }
    useEffect(() => {
        if (initialState && initialState.stage === 'location') {
            setLocationOptions(initialState.initialState.candidates)
        }
    }, [initialState])

    // 후보 갱신 구독: 소켓이 바뀌면(새로고침·토큰 갱신으로 재생성) 새 소켓에 다시 붙이고 이전 핸들러는 뗀다.
    useSocketEvent<LocationOption[]>(
        socket,
        'location-candidate-added',
        data => {
            if (Array.isArray(data)) setLocationOptions(data)
        }
    )

    // 후보 순서 그대로의 위치(못 찾은 후보는 빈칸)
    const pointsOfRef = useRef<({ lat: number; lng: number } | undefined)[]>([])
    pointsOfRef.current = locationOptions.map((_, i) => pointOf(i))
    // 이미 있는 장소를 넣으면 그 후보로 스크롤하고 잠깐 테두리를 보인다(C-RM3)
    const [highlightId, setHighlightId] = useState<string | null>(null)
    const itemRefs = useRef(new Map<string, HTMLDivElement>())
    useSocketEvent<{ candidateId?: string } | undefined>(
        socket,
        'location-candidate-duplicate',
        data => {
            const id = data?.candidateId
            if (typeof id !== 'string') return
            setHighlightId(id)
            // 이미 있는 후보면 지도도 그 후보로 옮긴다
            const index = optionsRef.current.findIndex(o => o.id === id)
            const hit = index >= 0 ? pointsOfRef.current[index] : undefined
            if (hit) panToPoint(hit.lat, hit.lng)
            itemRefs.current
                .get(id)
                ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
        }
    )
    useEffect(() => {
        if (!highlightId) return
        const t = setTimeout(() => setHighlightId(null), 1200)
        return () => clearTimeout(t)
    }, [highlightId])

    // 후보 마커: 목록이 바뀔 때마다 이전 마커를 지우고 다시 그린다(중복 마커 방지).
    const pointsKey = pointsRef.current.map(p => `${p.lat},${p.lng}`).join('|')
    const markersRef = useRef<{ setMap: (map: unknown) => void }[]>([])
    useEffect(() => {
        const map = mapRef.current
        if (!isLoaded || !kakao || !map) return
        markersRef.current.forEach(marker => marker.setMap(null))
        markersRef.current = pointsRef.current.map(point => {
            const marker = new kakao.maps.Marker({
                position: new kakao.maps.LatLng(point.lat, point.lng)
            })
            marker.setMap(map)
            return marker
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pointsKey, isLoaded, kakao, mapReady])
    useEffect(
        () => () => {
            markersRef.current.forEach(marker => marker.setMap(null))
            markersRef.current = []
        },
        []
    )

    // 후보를 누르면 지도를 그 후보로 옮긴다(투표는 다음 단계)
    const handleLocationSelect = (locationId: string) => {
        const index = locationOptions.findIndex(o => o.id === locationId)
        const hit = index >= 0 ? pointOf(index) : undefined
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

    // 지도에서 고른 위치는 사용자가 정한 점이라 좌표 그대로 보낸다. 이름은 서버가 '지도에서 고른 위치'로 붙이고,
    // 주소는 화면이 그때그때 찾아 보인다(CE-08, C-KP1)
    const handleMapLocationSelect = (lat: number, lng: number) => {
        const locationData: LocationCandidateDto = { ref: { lat, lng } }
        socket?.emit('add-location-candidate', withSeq(locationData))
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
                                <li className="text-caption-medium text-gray-6 px-16 pt-8">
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
                                                    <span className="text-caption-medium text-gray-6 shrink-0">
                                                        {formatDistance(
                                                            Number(
                                                                place.distance
                                                            )
                                                        )}
                                                    </span>
                                                )}
                                        </span>
                                        <span className="text-caption-medium text-gray-6">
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
                {/* 보이는 원은 40px, 누르는 영역은 투명 ::before 로 44px(C-FU6) */}
                {!mapError && (
                    <button
                        type="button"
                        onClick={handleLocate}
                        disabled={locating || !start}
                        aria-label="현재 위치로 이동"
                        aria-busy={locating}
                        className="shadow-drop-1 text-gray-7 absolute right-0 bottom-12 z-200 flex size-40 items-center justify-center rounded-full bg-white before:absolute before:-inset-2 before:content-[''] disabled:opacity-60">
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
                        className="text-caption-medium rounded-12 shadow-drop-1 text-gray-7 absolute right-48 bottom-12 left-0 z-200 bg-white px-12 py-8">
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
