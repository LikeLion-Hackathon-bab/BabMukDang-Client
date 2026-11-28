import { useCallback, useEffect, useMemo, useState } from 'react'

declare global {
    interface Window {
        kakao: any
    }
}

interface MapOptions {
    center?: { lat: number; lng: number }
    level?: number
}

// 카카오 지도 SDK는 지도를 쓰는 화면에서만 받는다(index.html 의 동기 <script> 대신).
// autoload=false 로 받은 뒤 kakao.maps.load 가 끝나야 kakao.maps.services 등을 쓸 수 있다.
const KAKAO_SDK_URL =
    'https://dapi.kakao.com/v2/maps/sdk.js?appkey=017c64ebee9b1fce961b388572cf503b&libraries=services&autoload=false'

let kakaoSdkPromise: Promise<void> | null = null

export function loadKakaoMapSdk(): Promise<void> {
    if (kakaoSdkPromise) return kakaoSdkPromise
    kakaoSdkPromise = new Promise<void>((resolve, reject) => {
        const finish = () => {
            const maps = window.kakao?.maps
            // 시험 대역(window.kakao 를 미리 심어 둔 경우)에는 load 가 없다.
            if (maps && typeof maps.load === 'function')
                maps.load(() => resolve())
            else if (maps) resolve()
            else reject(new Error('kakao maps sdk missing'))
        }
        if (window.kakao?.maps) {
            finish()
            return
        }
        const script = document.createElement('script')
        script.src = KAKAO_SDK_URL
        script.async = true
        script.onload = finish
        script.onerror = () => reject(new Error('kakao maps sdk load failed'))
        document.head.appendChild(script)
    }).catch(error => {
        // 네트워크 실패 뒤 다시 들어오면 새로 받도록 비운다.
        kakaoSdkPromise = null
        throw error
    })
    return kakaoSdkPromise
}

export function useKakaoMap() {
    const [isLoaded, setIsLoaded] = useState<boolean>(false)

    useEffect(() => {
        let active = true
        loadKakaoMapSdk()
            .then(() => {
                if (active) setIsLoaded(true)
            })
            .catch(error => console.error(error))
        return () => {
            active = false
        }
    }, [])

    const kakao = useMemo(() => (isLoaded ? window.kakao : null), [isLoaded])

    const createMap = useCallback(
        (container: HTMLElement, options?: MapOptions) => {
            if (!kakao) return null
            const center = options?.center
                ? new kakao.maps.LatLng(options.center.lat, options.center.lng)
                : new kakao.maps.LatLng(37.5665, 126.978)
            const level = options?.level ?? 3
            const map = new kakao.maps.Map(container, { center, level })
            return map
        },
        [kakao]
    )

    const createPlaces = useCallback(() => {
        if (!kakao) return null
        return new kakao.maps.services.Places()
    }, [kakao])

    const createGeocoder = useCallback(() => {
        if (!kakao) return null
        return new kakao.maps.services.Geocoder()
    }, [kakao])

    return {
        isLoaded,
        kakao,
        createMap,
        createPlaces,
        createGeocoder
    }
}
