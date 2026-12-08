import { useEffect, useState } from 'react'

export type LatLng = { lat: number; lng: number }

// 피드를 여는 것만으로 위치 권한 창을 띄우지 않는다. 이미 허용된 경우에만 현재 위치를 읽고,
// 그 밖에는 null 을 돌려줘서 카드가 거리 없이 주소만 보이게 한다.
let cached: { at: number; pos: LatLng } | null = null
const MAX_AGE_MS = 10 * 60 * 1000

export function useViewerPosition(enabled: boolean): LatLng | null {
    const [pos, setPos] = useState<LatLng | null>(cached?.pos ?? null)
    useEffect(() => {
        if (!enabled || typeof navigator === 'undefined') return
        if (cached && Date.now() - cached.at < MAX_AGE_MS) {
            setPos(cached.pos)
            return
        }
        if (!navigator.geolocation || !navigator.permissions?.query) return
        let alive = true
        navigator.permissions
            .query({ name: 'geolocation' as PermissionName })
            .then(status => {
                if (!alive || status.state !== 'granted') return
                navigator.geolocation.getCurrentPosition(
                    p => {
                        const next = {
                            lat: p.coords.latitude,
                            lng: p.coords.longitude
                        }
                        cached = { at: Date.now(), pos: next }
                        if (alive) setPos(next)
                    },
                    () => {},
                    { maximumAge: MAX_AGE_MS, timeout: 5000 }
                )
            })
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [enabled])
    return pos
}

// 두 좌표 사이 거리(미터, 하버사인).
export function distanceMeters(a: LatLng, b: LatLng): number {
    const R = 6371000
    const toRad = (d: number) => (d * Math.PI) / 180
    const dLat = toRad(b.lat - a.lat)
    const dLng = toRad(b.lng - a.lng)
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(a.lat)) *
            Math.cos(toRad(b.lat)) *
            Math.sin(dLng / 2) ** 2
    return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(m: number): string {
    if (!Number.isFinite(m) || m < 0) return ''
    if (m < 1000) return `${Math.round(m)}m`
    return `${(m / 1000).toFixed(1)}km`
}
