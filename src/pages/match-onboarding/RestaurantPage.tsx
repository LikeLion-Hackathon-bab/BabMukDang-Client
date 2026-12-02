import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { RestaurantCard } from '@/components'
import { RestaurantMap } from '@/components/features/onboarding/RestaurantMap'
import { useSocket } from '@/contexts/SocketContext'
import { isValidPoint } from '@/lib/kakaoMapLinks'
import { useAuthStore } from '@/store'

interface Restaurant {
    id: string
    place_name: string
    category_name: string
    category_group_name: string
    distance: string
    road_address_name: string
    address_name: string
    phone: string
    selectUsers: string[]
    place_url?: string
    // Socket 이 카카오 검색 결과에 붙여 보내는 좌표(lat·lng). 없으면 카카오 원본 x(경도)·y(위도)
    lat?: number
    lng?: number
    x?: string
    y?: string
}
type RestaurantPickUpdatedDto = RestaurantPickUpdate[]

interface RestaurantPickUpdate {
    restaurantId: string
    userId: string
}

export function RestaurantPage() {
    const [restaurantList, setRestaurantList] = useState<Restaurant[]>([])
    // Socket 608d164: 식당 검색 실패면 initialRestaurants: [] + searchFailed: true (옛 Socket 은 없음)
    const [searchFailed, setSearchFailed] = useState<string | null>(null)
    const [loaded, setLoaded] = useState(false)
    // '다시 검색하기'를 연달아 누르면 그때마다 연결을 끊고 다시 붙어 검색이 겹친다. 다음 상태가 올 때까지 막는다(#66 리뷰 minor)
    const [retrying, setRetrying] = useState(false)
    // 다시 붙지 못해 상태가 오지 않아도 버튼이 영영 막히지 않게 10초 뒤 풀어 준다
    useEffect(() => {
        if (!retrying) return
        const timer = setTimeout(() => setRetrying(false), 10_000)
        return () => clearTimeout(timer)
    }, [retrying])

    const { initialState, socket, reconnect, withSeq, finalState } = useSocket()
    const { userId } = useAuthStore()
    useEffect(() => {
        if (initialState && initialState.stage === 'restaurant') {
            const state = initialState.initialState
            setLoaded(true)
            setRetrying(false)
            // 안내는 한 문장으로 쓰고 아래 '다시 검색하기' 버튼과 맞춘다. 같은 때 오는
            // action-rejected search-failed 토스트는 이 단계에서 띄우지 않는다(CE-06)
            setSearchFailed(
                state?.searchFailed
                    ? '식당을 찾지 못했어요. 다시 검색해 주세요.'
                    : null
            )
            setRestaurantList(
                (initialState.initialState.initialRestaurants ?? []).map(
                    (restaurant: Restaurant) => ({
                        ...restaurant,
                        selectUsers:
                            initialState.initialState.restaurantUserList
                                .filter(
                                    (item: any) =>
                                        item.restaurantId === restaurant.id
                                )
                                .map((item: any) => item.userId)
                    })
                )
            )
        }
    }, [initialState])
    const onClickRestaurant = (restaurant: any) => {
        socket?.emit(
            'pick-restaurant',
            withSeq({ restaurantId: restaurant.id })
        )
    }
    // 선택 갱신 구독: 소켓이 바뀌면(새로고침·토큰 갱신으로 재생성) 새 소켓에 다시 붙이고 이전 핸들러는 뗀다.
    useEffect(() => {
        if (!socket) return
        const handlePickUpdated = (data: RestaurantPickUpdatedDto) => {
            if (!Array.isArray(data)) return
            setRestaurantList(prev =>
                prev.map(restaurant => ({
                    ...restaurant,
                    selectUsers: data
                        .filter(item => item.restaurantId === restaurant.id)
                        .map(item => item.userId)
                }))
            )
        }
        socket.on('restaurant-pick-updated', handlePickUpdated)
        return () => {
            socket.off('restaurant-pick-updated', handlePickUpdated)
        }
    }, [socket])
    // 지도(7번): 목록 번호와 같은 숫자 핀. 좌표가 없는 식당은 핀만 뺀다
    const points = useMemo(
        () =>
            restaurantList.map((restaurant, index) => ({
                id: restaurant.id,
                name: restaurant.place_name,
                lat: Number(restaurant.lat ?? restaurant.y),
                lng: Number(restaurant.lng ?? restaurant.x),
                order: index + 1
            })),
        [restaurantList]
    )
    // 만남 장소 좌표. Socket 은 들어올 때와 단계가 바뀔 때 final.location 에 lat·lng 를 함께 보낸다
    const meetingLocation = finalState?.location
    const menuLabel: string | undefined = finalState?.menu?.label
    const meetingPlace = useMemo(
        () =>
            meetingLocation?.lat !== undefined &&
            meetingLocation?.lng !== undefined
                ? { lat: meetingLocation.lat, lng: meetingLocation.lng }
                : null,
        [meetingLocation?.lat, meetingLocation?.lng]
    )
    const myPickId =
        (userId &&
            restaurantList.find(r => r.selectUsers.includes(userId))?.id) ||
        null
    const [activeId, setActiveId] = useState<string | null>(null)
    // 핀이나 번호를 눌러 고른 직후에는 스크롤 위치로 강조를 덮어쓰지 않는다
    const manualUntilRef = useRef(0)
    const listRef = useRef<HTMLDivElement>(null)

    // 스크롤 연동: 지도 바로 아래를 지나는 카드를 '보고 있는 식당'으로 삼는다
    useEffect(() => {
        if (restaurantList.length === 0) return
        let frame = 0
        const pick = () => {
            frame = 0
            if (Date.now() < manualUntilRef.current) return
            const list = listRef.current
            if (!list) return
            const map = list.querySelector('[data-testid="restaurant-map"]')
            const line = (map?.getBoundingClientRect().bottom ?? 0) + 8
            const cards = list.querySelectorAll<HTMLElement>(
                '[data-restaurant-id]'
            )
            for (const card of cards) {
                const rect = card.getBoundingClientRect()
                // 절반 넘게 지도 아래로 보이는 첫 카드
                if (rect.bottom - line > rect.height / 2) {
                    const id = card.dataset.restaurantId ?? null
                    setActiveId(prev => (prev === id ? prev : id))
                    return
                }
            }
        }
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(pick)
        }
        // 처음 들어왔을 때도 지도 아래 첫 카드를 강조한다
        onScroll()
        // 페이지를 굴리는 요소가 window 가 아닐 수도 있어 문서 전체에서 잡는다(capture)
        document.addEventListener('scroll', onScroll, {
            passive: true,
            capture: true
        })
        return () => {
            document.removeEventListener('scroll', onScroll, { capture: true })
            if (frame) cancelAnimationFrame(frame)
        }
    }, [restaurantList.length])

    const [mapAvailable, setMapAvailable] = useState(false)
    const pointIds = useMemo(
        () =>
            new Set(
                points.filter(p => isValidPoint(p.lat, p.lng)).map(p => p.id)
            ),
        [points]
    )
    const showOnMap = useCallback((id: string) => {
        manualUntilRef.current = Date.now() + 800
        setActiveId(id)
    }, [])
    // 핀을 누르면 그 카드를 목록 가운데로 가져온다(투표는 하지 않는다)
    const onPinClick = useCallback(
        (id: string) => {
            showOnMap(id)
            const card = listRef.current?.querySelector<HTMLElement>(
                `[data-restaurant-id="${CSS.escape(id)}"]`
            )
            if (!card) return
            const reduce = window.matchMedia?.(
                '(prefers-reduced-motion: reduce)'
            ).matches
            // 위에 붙은 지도에 가리지 않도록 지도 높이만큼 띄워서 세운다
            const map = listRef.current?.querySelector<HTMLElement>(
                '[data-testid="restaurant-map"]'
            )
            card.style.scrollMarginTop = `${(map?.offsetHeight ?? 0) + 12}px`
            card.scrollIntoView({
                block: 'start',
                behavior: reduce ? 'auto' : 'smooth'
            })
        },
        [showOnMap]
    )

    return (
        <>
            <div
                ref={listRef}
                className="flex flex-col gap-10">
                {restaurantList.length > 0 && (
                    <RestaurantMap
                        points={points}
                        meetingPlace={meetingPlace}
                        activeId={activeId}
                        myPickId={myPickId}
                        onPinClick={onPinClick}
                        onAvailableChange={setMapAvailable}
                    />
                )}
                {/* 검색 실패·후보 없음은 빈 목록 대신 안내(D2). 검색 실패 토스트는 이 단계에서 띄우지 않는다(CE-06) */}
                {restaurantList.length === 0 && (searchFailed || loaded) && (
                    <div className="rounded-12 flex flex-col items-center gap-12 bg-white p-16">
                        <p
                            role={searchFailed ? 'alert' : 'status'}
                            className="text-body2-medium text-gray-6 text-center break-keep">
                            {searchFailed ||
                                (menuLabel
                                    ? `만남 장소 2km 안에서 '${menuLabel}' 파는 식당을 찾지 못했어요. 위 '다시 고르기'로 메뉴를 바꿔 보세요.`
                                    : '만남 장소 2km 안에서 식당을 찾지 못했어요.')}
                        </p>
                        {/* 검색 실패는 자동으로 다시 연결하지 않는다. 누를 때만 다시 들어가 다시 검색한다(socket-followups §2) */}
                        {searchFailed && (
                            <button
                                type="button"
                                disabled={retrying}
                                onClick={() => {
                                    if (retrying) return
                                    setRetrying(true)
                                    reconnect()
                                }}
                                className="text-body2-semibold min-h-44 rounded-full bg-black px-16 text-white disabled:opacity-50">
                                {retrying
                                    ? '다시 검색하는 중…'
                                    : '다시 검색하기'}
                            </button>
                        )}
                    </div>
                )}
                {restaurantList.map((restaurant, index) => (
                    <RestaurantCard
                        key={restaurant.id}
                        restaurant={restaurant}
                        onClick={restaurant => {
                            // 투표한 식당을 지도에서도 바로 보여 준다
                            showOnMap(restaurant.id)
                            onClickRestaurant(restaurant)
                        }}
                        order={index + 1}
                        // 지도를 못 띄우거나 좌표가 없는 식당은 '지도에서 보기' 번호 버튼을 내지 않는다
                        onShowOnMap={
                            mapAvailable && pointIds.has(restaurant.id)
                                ? restaurant => showOnMap(restaurant.id)
                                : undefined
                        }
                        active={activeId === restaurant.id}
                    />
                ))}
            </div>
        </>
    )
}
