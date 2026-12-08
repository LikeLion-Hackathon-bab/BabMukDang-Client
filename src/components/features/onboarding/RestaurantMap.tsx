import { memo, useCallback, useEffect, useRef, useState } from 'react'

import { useKakaoMap } from '@/hooks/useKakaoMap'
import { isValidPoint } from '@/lib/kakaoMapLinks'

export interface RestaurantMapPoint {
    id: string
    name: string
    lat: number
    lng: number
    // 목록 카드와 같은 번호(1부터)
    order: number
}

interface RestaurantMapProps {
    points: RestaurantMapPoint[]
    // 만남 장소. 숫자 핀과 모양을 다르게 그린다
    meetingPlace?: { lat: number; lng: number } | null
    // 지금 목록에서 보고 있는 식당
    activeId: string | null
    // 내가 투표한 식당
    myPickId: string | null
    // 지도를 띄울 수 있는지(키·SDK·좌표). 못 띄우면 목록의 '지도에서 보기' 번호 버튼을 감춘다
    onAvailableChange?: (available: boolean) => void
    // 핀을 누르면 목록의 그 카드로 간다(투표는 하지 않는다)
    onPinClick: (id: string) => void
}

const COLLAPSE_KEY = 'restaurantMapCollapsed'
const readCollapsed = () => {
    try {
        return localStorage.getItem(COLLAPSE_KEY) === '1'
    } catch {
        return false
    }
}
const writeCollapsed = (value: boolean) => {
    try {
        if (value) localStorage.setItem(COLLAPSE_KEY, '1')
        else localStorage.removeItem(COLLAPSE_KEY)
    } catch {
        // 개인 정보 보호 모드 등에서 저장이 막혀도 지도는 그대로 쓴다
    }
}

// 핀 모양. 문자열 그대로 두어야 tailwind 가 class 를 찾는다.
const PIN_BASE =
    'flex items-center justify-center rounded-full font-semibold leading-none shadow-drop-1 cursor-pointer select-none'
// 색은 내 선택(주황)이 먼저, 크기는 지금 보고 있는 식당이 크다. 카드의 '내 선택' 표시와 같은 색이다.
const PIN_SMALL = 'size-24 text-[12px]'
const PIN_BIG = 'size-32 text-[14px]'
const PIN_IDLE = 'bg-white border border-gray-3 text-gray-7'
const PIN_MINE = 'bg-primary-main text-white ring-2 ring-white'
const PIN_ACTIVE = 'bg-gray-8 text-white'

const pinClass = (active: boolean, mine: boolean) =>
    `${PIN_BASE} ${active ? PIN_BIG : PIN_SMALL} ${mine ? PIN_MINE : active ? PIN_ACTIVE : PIN_IDLE}`

// 처음 보여 줄 범위: 만남 장소에서 이 거리 안의 식당만 담는다(서버 검색 반경 2km + 여유).
// 예전 방에 남은 먼 식당 때문에 지도가 서울 전체로 넓어지지 않게 한다.
const FIT_RADIUS_M = 2500
const distanceM = (
    a: { lat: number; lng: number },
    b: { lat: number; lng: number }
) => {
    const rad = Math.PI / 180
    const dLat = (b.lat - a.lat) * rad
    const dLng = (b.lng - a.lng) * rad
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2
    return 2 * 6371000 * Math.asin(Math.sqrt(h))
}

// 이 화면에서 쓰는 카카오 지도 기능만 적는다(SDK 에 타입이 없다)
interface KakaoOverlay {
    setMap: (map: unknown) => void
    setZIndex: (zIndex: number) => void
}
interface KakaoMapInstance {
    setZoomable: (zoomable: boolean) => void
    setBounds: (bounds: unknown, ...padding: number[]) => void
    setCenter: (latlng: unknown) => void
    panTo: (latlng: unknown) => void
    relayout: () => void
}
type Pin = {
    overlay: KakaoOverlay
    el: HTMLButtonElement
    lat: number
    lng: number
}

// 식당 고르기 단계의 미니 지도(7번). 목록이 주인이고 지도는 위치를 보여 주는 보조다.
// 지도는 한 번만 만들고, 소켓으로 투표가 바뀌어도 핀의 모양만 바꾼다.
export const RestaurantMap = memo(function RestaurantMap({
    points,
    meetingPlace,
    activeId,
    myPickId,
    onPinClick,
    onAvailableChange
}: RestaurantMapProps) {
    const { isLoaded, error, kakao, createMap } = useKakaoMap()
    const containerRef = useRef<HTMLDivElement>(null)
    const mapRef = useRef<KakaoMapInstance | null>(null)
    const pinsRef = useRef<Map<string, Pin>>(new Map())
    const meetingRef = useRef<KakaoOverlay | null>(null)
    const fittedKeyRef = useRef<string>('')
    const [collapsed, setCollapsed] = useState(readCollapsed)
    const onPinClickRef = useRef(onPinClick)
    onPinClickRef.current = onPinClick
    // 핀을 새로 그릴 때 지금 강조·내 투표를 바로 입힌다(SDK 가 목록보다 늦게 와도 맞게)
    const activeRef = useRef(activeId)
    activeRef.current = activeId
    const myPickRef = useRef(myPickId)
    myPickRef.current = myPickId

    const validPoints = points.filter(p => isValidPoint(p.lat, p.lng))
    const meeting =
        meetingPlace && isValidPoint(meetingPlace.lat, meetingPlace.lng)
            ? meetingPlace
            : null
    // 좌표 목록이 같으면 핀을 다시 만들지 않는다
    const pointsKey = validPoints
        .map(p => `${p.id}:${p.lat}:${p.lng}:${p.order}`)
        .join('|')
    const meetingKey = meeting ? `${meeting.lat}:${meeting.lng}` : ''

    const fitAll = useCallback(() => {
        const map = mapRef.current
        if (!map || !kakao) return
        const bounds = new kakao.maps.LatLngBounds()
        let count = 0
        pinsRef.current.forEach(pin => {
            if (meeting && distanceM(meeting, pin) > FIT_RADIUS_M) return
            bounds.extend(new kakao.maps.LatLng(pin.lat, pin.lng))
            count += 1
        })
        if (meeting) {
            bounds.extend(new kakao.maps.LatLng(meeting.lat, meeting.lng))
            count += 1
        }
        if (count === 0) return
        if (count === 1) {
            // 만남 장소가 있으면 그곳을, 없으면 하나뿐인 식당을 가운데에 둔다
            const only = [...pinsRef.current.values()][0]
            map.setCenter(
                meeting
                    ? new kakao.maps.LatLng(meeting.lat, meeting.lng)
                    : new kakao.maps.LatLng(only.lat, only.lng)
            )
            return
        }
        map.setBounds(bounds, 32, 24, 24, 24)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kakao, meetingKey])

    // 지도 만들기(한 번)
    useEffect(() => {
        if (!isLoaded || !kakao || !containerRef.current || mapRef.current)
            return
        if (validPoints.length === 0) return
        const first = validPoints[0]
        const map = createMap(containerRef.current, {
            center: meeting ?? { lat: first.lat, lng: first.lng },
            level: 5
        })
        if (!map) return
        const instance = map as KakaoMapInstance
        // 두 손가락으로 벌려 확대할 수 있게 둔다. 예전에는 꺼 두어서 두 번 탭할 때만 확대됐다
        instance.setZoomable(true)
        mapRef.current = instance
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isLoaded, kakao, createMap, pointsKey])

    // 식당 핀과 만남 장소 핀(좌표 목록이 바뀔 때만 다시 그린다)
    useEffect(() => {
        const map = mapRef.current
        if (!map || !kakao) return
        pinsRef.current.forEach(pin => pin.overlay.setMap(null))
        pinsRef.current = new Map()
        validPoints.forEach(point => {
            const el = document.createElement('button')
            el.type = 'button'
            // 지도는 화면 낭독기에서 숨긴다. 같은 내용은 목록 번호 버튼이 맡는다
            el.tabIndex = -1
            el.textContent = String(point.order)
            el.dataset.pin = point.id
            const active = point.id === activeRef.current
            const mine = point.id === myPickRef.current
            el.className = pinClass(active, mine)
            el.addEventListener('click', event => {
                event.stopPropagation()
                onPinClickRef.current(point.id)
            })
            const overlay = new kakao.maps.CustomOverlay({
                position: new kakao.maps.LatLng(point.lat, point.lng),
                content: el,
                yAnchor: 0.5,
                zIndex: active ? 3 : mine ? 2 : 1,
                clickable: true
            })
            overlay.setMap(map)
            pinsRef.current.set(point.id, {
                overlay,
                el,
                lat: point.lat,
                lng: point.lng
            })
        })
        meetingRef.current?.setMap(null)
        meetingRef.current = null
        if (meeting) {
            const el = document.createElement('span')
            el.textContent = '만남'
            el.className =
                'rounded-full bg-black px-8 py-4 text-[12px] font-semibold leading-none text-white shadow-drop-1'
            const overlay = new kakao.maps.CustomOverlay({
                position: new kakao.maps.LatLng(meeting.lat, meeting.lng),
                content: el,
                // 바로 옆 식당 핀에 가리지 않게 위로 띄운다
                yAnchor: 1.9,
                zIndex: 0
            })
            overlay.setMap(map)
            meetingRef.current = overlay
        }
        // 처음 그릴 때(또는 다시 검색해 목록이 바뀌었을 때)만 모두 보이게 맞춘다
        const key = `${pointsKey}#${meetingKey}`
        if (fittedKeyRef.current !== key) {
            fittedKeyRef.current = key
            fitAll()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [kakao, pointsKey, meetingKey, isLoaded, fitAll])

    // 강조와 내 투표 표시만 바꾼다
    useEffect(() => {
        pinsRef.current.forEach((pin, id) => {
            const active = id === activeId
            pin.el.className = pinClass(active, id === myPickId)
            pin.overlay.setZIndex(active ? 3 : id === myPickId ? 2 : 1)
        })
    }, [activeId, myPickId, pointsKey])

    // 목록에서 보고 있는 식당으로 지도를 옮긴다(확대 수준은 그대로)
    useEffect(() => {
        const map = mapRef.current
        const pin = activeId ? pinsRef.current.get(activeId) : undefined
        if (!map || !kakao || !pin) return
        map.panTo(new kakao.maps.LatLng(pin.lat, pin.lng))
    }, [activeId, kakao])

    // 접고 펼 때 지도 크기를 다시 잰다
    // 접힌 채 만든 지도는 크기가 0이라 펼 때 범위도 다시 맞춘다
    const firstCollapseEffect = useRef(true)
    useEffect(() => {
        if (firstCollapseEffect.current) {
            firstCollapseEffect.current = false
            return
        }
        const map = mapRef.current
        if (collapsed || !map || !kakao) return
        map.relayout()
        // 보고 있던 식당이 있으면 그곳을, 없으면 전체를 보인다
        const pin = activeRef.current
            ? pinsRef.current.get(activeRef.current)
            : undefined
        if (pin) map.setCenter(new kakao.maps.LatLng(pin.lat, pin.lng))
        else fitAll()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [collapsed])

    useEffect(
        () => () => {
            pinsRef.current.forEach(pin => pin.overlay.setMap(null))
            pinsRef.current = new Map()
            meetingRef.current?.setMap(null)
        },
        []
    )

    const available = !error && validPoints.length > 0
    useEffect(() => {
        onAvailableChange?.(available)
        // 지도 칸이 사라지면 다음에 새 칸에 다시 만든다
        if (!available) {
            pinsRef.current.forEach(pin => pin.overlay.setMap(null))
            pinsRef.current = new Map()
            meetingRef.current?.setMap(null)
            meetingRef.current = null
            mapRef.current = null
            fittedKeyRef.current = ''
        }
    }, [available, onAvailableChange])

    // 키가 없거나 SDK 를 받지 못하면 지도 칸을 숨긴다. 목록만으로도 투표는 된다
    if (!available) return null

    const toggle = () => {
        setCollapsed(prev => {
            writeCollapsed(!prev)
            return !prev
        })
    }

    return (
        <div
            data-testid="restaurant-map"
            className="rounded-12 shadow-drop-1 bg-gray-2 pointer-events-auto sticky top-0 isolate z-20 overflow-hidden">
            <div
                id="restaurant-map-canvas"
                ref={containerRef}
                aria-hidden="true"
                className={`${collapsed ? 'hidden' : 'block'} h-[clamp(120px,26svh,180px)] w-full ${isLoaded ? '' : 'animate-pulse'}`}
            />
            {collapsed ? (
                <button
                    type="button"
                    aria-expanded={false}
                    aria-controls="restaurant-map-canvas"
                    onClick={toggle}
                    className="text-body2-semibold text-gray-7 flex min-h-44 w-full items-center justify-center gap-4 bg-white">
                    지도 펴기 · {validPoints.length}곳
                </button>
            ) : (
                <>
                    <button
                        type="button"
                        aria-expanded={true}
                        aria-controls="restaurant-map-canvas"
                        onClick={toggle}
                        className="text-caption-medium text-gray-7 shadow-drop-1 absolute top-6 right-6 z-10 flex min-h-32 items-center rounded-full bg-white px-12 before:absolute before:-inset-6 before:content-['']">
                        지도 접기
                    </button>
                    <button
                        type="button"
                        onClick={fitAll}
                        className="text-caption-medium text-gray-7 shadow-drop-1 absolute right-6 bottom-6 z-10 flex min-h-32 items-center rounded-full bg-white px-12 before:absolute before:-inset-6 before:content-['']">
                        전체 보기
                    </button>
                </>
            )}
        </div>
    )
})
