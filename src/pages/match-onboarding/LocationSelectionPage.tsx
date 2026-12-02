import { useState, useEffect, useRef } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { KakaoMap, LocationCadidateItem, SearchInput } from '@/components'
import { useKakaoMap } from '@/hooks'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'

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
}

interface LocationOption extends LocationCandidateDto {
    id: string
    isSelected: boolean
}

export function LocationSelectionPage() {
    const { socket, initialState, withSeq } = useSocket()

    const [locationOptions, setLocationOptions] = useState<LocationOption[]>([])
    // KakaoMap이 생성한 kakao.maps.Map 인스턴스를 넣어 준다.
    const mapRef = useRef<unknown>(null)
    const { isLoaded, error: mapError, kakao, createPlaces } = useKakaoMap()
    const [searchResults, setSearchResults] = useState<PlaceResult[]>([])
    const [searchMessage, setSearchMessage] = useState('')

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
        createPlaces()?.keywordSearch(
            query,
            (data: PlaceResult[], status: string) => {
                if (status === kakao.maps.services.Status.OK) {
                    setSearchResults(data)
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
            }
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
            itemRefs.current
                .get(id)
                ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
        }
        socket.on('location-candidate-duplicate', onDuplicate)
        return () => {
            socket.off('location-candidate-duplicate', onDuplicate)
        }
    }, [socket])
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
    }, [locationOptions, isLoaded, kakao])
    useEffect(
        () => () => {
            markersRef.current.forEach(marker => marker.setMap(null))
            markersRef.current = []
        },
        []
    )

    const handleLocationSelect = (locationId: string) => {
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
                            {searchResults.map(place => (
                                <li key={place.id}>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            handleSelectSearchResult(place)
                                        }
                                        className="flex w-full flex-col items-start px-16 py-10 text-left">
                                        <span className="text-body2-semibold text-black">
                                            {place.place_name}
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
                    height="300px"></KakaoMap>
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
