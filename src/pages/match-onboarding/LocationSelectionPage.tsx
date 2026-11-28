import { useState, useEffect, useRef } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { KakaoMap, LocationCadidateItem, SearchInput } from '@/components'
import { useKakaoMap } from '@/hooks'

interface LocationCandidateDto {
    placeName: string
    lat: number
    lng: number
    address?: string
}

interface PlaceResult {
    id: string
    place_name: string
    address_name: string
    road_address_name: string
    x: string
    y: string
}

interface LocationOption extends LocationCandidateDto {
    id: string
    isSelected: boolean
}

export function LocationSelectionPage() {
    const { socket, initialState, matchType } = useSocket()

    const [locationOptions, setLocationOptions] = useState<LocationOption[]>([])
    const mapRef = useRef<HTMLDivElement>(null)
    const { isLoaded, kakao, createPlaces } = useKakaoMap()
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
            address: place.road_address_name || place.address_name
        }
        socket?.emit('add-location-candidate', locationData)
        setSearchResults([])
        setSearchMessage('')
    }
    useEffect(() => {
        if (initialState && initialState.stage === 'location') {
            setLocationOptions(initialState.initialState.candidates)
        }
    }, [initialState])

    useEffect(() => {
        socket?.on('location-candidate-added', (data: any) => {
            setLocationOptions(data)
            data.forEach((location: any) => {
                console.log(location, mapRef.current)
                const latlng = new window.kakao.maps.LatLng(
                    location.lat,
                    location.lng
                )
                const marker = new window.kakao.maps.Marker({
                    position: latlng
                })
                marker.setMap(mapRef.current)
            })
        })
    }, [])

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
        // 새로운 위치 옵션 추가
        const newLocation: LocationOption = {
            id: Date.now().toString(),
            placeName: `새로운 위치 (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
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

            socket?.emit('add-location-candidate', locationData)
            // await locationApi.sendLocationSelection(locationData)
            console.log('위치 데이터가 서버에 전송되었습니다:', locationData)
        } catch (error) {
            console.error('위치 데이터 전송 실패:', error)
        }
    }

    return (
        <>
            {/* Map */}
            <div className="relative">
                <div
                    className="pointer-events-none absolute left-0 z-200 -ml-20 h-full w-screen select-none"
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
                    <LocationCadidateItem
                        key={location.id}
                        location={location}
                        onClick={() => handleLocationSelect(location.id)}
                    />
                ))}
            </div>
        </>
    )
}
