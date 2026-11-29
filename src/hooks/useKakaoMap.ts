import { useCallback, useEffect, useMemo, useState } from 'react'

import {
    KAKAO_MAP_KEY_ENV,
    kakaoMapSdkUrlFromEnv,
    type KakaoMapError
} from '@/lib/kakaoMapEnv'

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
// JavaScript 키는 VITE_KAKAO_MAP_JS_KEY 로 받는다(.env.example, README "환경변수").

export class KakaoMapLoadError extends Error {
    readonly reason: KakaoMapError
    constructor(reason: KakaoMapError, message: string) {
        super(message)
        this.reason = reason
    }
}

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
            else
                reject(
                    new KakaoMapLoadError(
                        'load-failed',
                        'kakao maps sdk missing'
                    )
                )
        }
        if (window.kakao?.maps) {
            finish()
            return
        }
        const sdkUrl = kakaoMapSdkUrlFromEnv(import.meta.env)
        if (!sdkUrl) {
            reject(
                new KakaoMapLoadError(
                    'missing-key',
                    `${KAKAO_MAP_KEY_ENV} is not set`
                )
            )
            return
        }
        const script = document.createElement('script')
        script.src = sdkUrl
        script.async = true
        script.onload = () => {
            // 응답이 막혀 kakao.maps 가 없으면 태그를 지워 다시 들어올 때 쌓이지 않게 한다.
            if (!window.kakao?.maps) script.remove()
            finish()
        }
        script.onerror = () => {
            // 실패한 태그를 남기면 다시 들어올 때 같은 태그가 쌓인다.
            script.remove()
            reject(
                new KakaoMapLoadError(
                    'load-failed',
                    'kakao maps sdk load failed'
                )
            )
        }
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
    const [error, setError] = useState<KakaoMapError | null>(null)

    useEffect(() => {
        let active = true
        loadKakaoMapSdk()
            .then(() => {
                if (active) setIsLoaded(true)
            })
            .catch(err => {
                console.error(err)
                if (!active) return
                setError(
                    err instanceof KakaoMapLoadError
                        ? err.reason
                        : 'load-failed'
                )
            })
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
        error,
        kakao,
        createMap,
        createPlaces,
        createGeocoder
    }
}
