import React, { useEffect, useRef, useState, useCallback } from 'react'
import { useKakaoMap } from '@/hooks'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'

interface KakaoMapProps {
    ref?: React.RefObject<any>
    onLocationSelect?: (lat: number, lng: number, address: string) => void
    width?: string
    height?: string
    /** 첫 중심. null 이면 아직 정하는 중이라 지도를 만들지 않고 기다린다. 없으면 서울시청 */
    center?: { lat: number; lng: number } | null
    /** 지도를 만든 뒤 한 번 불린다(마커를 그 지도에 올리려고) */
    onMapReady?: (map: unknown) => void
    children?: React.ReactNode
}

declare global {
    interface Window {
        kakao: any
    }
}

export function KakaoMap({
    onLocationSelect,
    ref,
    width = 'var(--app-width)',
    height = '260px',
    center,
    onMapReady,
    children
}: KakaoMapProps) {
    const mapRef = useRef<HTMLDivElement>(null)
    const [, setMap] = useState<any>(null)
    // 지도는 한 번만 만든다. 예전에는 부모가 다시 그려질 때마다(후보 추가 등)
    // 새 지도를 만들어 화면이 첫 위치로 되돌아갔다.
    const createdRef = useRef(false)
    const onSelectRef = useRef(onLocationSelect)
    useEffect(() => {
        onSelectRef.current = onLocationSelect
    }, [onLocationSelect])
    const [markers, setMarkers] = useState<any[]>([])
    const markersRef = useRef<any[]>([])
    const { isLoaded, error, kakao, createMap, createGeocoder } = useKakaoMap()

    // markers 상태가 업데이트될 때마다 ref도 업데이트
    useEffect(() => {
        markersRef.current = markers
    }, [markers])

    const initMap = useCallback(() => {
        if (!mapRef.current || !isLoaded || !kakao) return
        if (center === null || createdRef.current) return
        try {
            const kakaoMap = createMap(mapRef.current, {
                center: center ?? { lat: 37.5665, lng: 126.978 },
                level: 3
            })
            if (!kakaoMap) return
            createdRef.current = true
            if (ref) ref.current = kakaoMap
            setMap(kakaoMap)
            onMapReady?.(kakaoMap)

            // 지도 클릭 이벤트
            kakao.maps.event.addListener(
                kakaoMap,
                'click',
                (mouseEvent: any) => {
                    const latlng = mouseEvent.latLng
                    const lat = latlng.getLat()
                    const lng = latlng.getLng()

                    // 기존 마커 제거 (ref 사용)
                    markersRef.current.forEach(marker => marker.setMap(null))

                    // 새 마커 추가
                    const marker = new kakao.maps.Marker({
                        position: latlng
                    })
                    marker.setMap(kakaoMap)
                    setMarkers([marker])

                    // 주소 검색
                    const geocoder = createGeocoder()
                    if (!geocoder) return
                    geocoder.coord2Address(
                        lng,
                        lat,
                        (result: any, status: any) => {
                            if (status === kakao.maps.services.Status.OK) {
                                const address = result[0].address.address_name
                                onSelectRef.current?.(lat, lng, address)
                            } else {
                                // 주소를 못 찾으면 비워 둔다. 이름은 '지도에서 고른 위치'가 된다(CE-08)
                                onSelectRef.current?.(lat, lng, '')
                            }
                        }
                    )
                }
            )
        } catch (error) {
            console.error('카카오맵 초기화 오류:', error)
        }
    }, [center, createGeocoder, createMap, isLoaded, kakao, ref, onMapReady])

    // API가 로드되면 지도 초기화
    useEffect(() => {
        initMap()
    }, [initMap])

    return (
        <div
            ref={mapRef}
            style={{
                width,
                height
            }}
            className="relative -ml-20">
            {error && (
                <div
                    role="alert"
                    className="bg-gray-1 text-body2-medium text-gray-6 absolute inset-0 flex items-center justify-center px-40 text-center">
                    {kakaoMapErrorMessage(error)}
                </div>
            )}
            {children}
        </div>
    )
}
