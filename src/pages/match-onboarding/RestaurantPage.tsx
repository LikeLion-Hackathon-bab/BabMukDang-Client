import { useEffect, useState } from 'react'

import { RestaurantCard } from '@/components'
import { useSocket } from '@/contexts/SocketContext'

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

    const { initialState, socket, reconnect, withSeq } = useSocket()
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
    return (
        <>
            <div className="flex flex-col gap-10">
                {/* 검색 실패·후보 없음은 빈 목록 대신 안내(D2). 검색 실패 토스트는 이 단계에서 띄우지 않는다(CE-06) */}
                {restaurantList.length === 0 && (searchFailed || loaded) && (
                    <div className="rounded-12 flex flex-col items-center gap-12 bg-white p-16">
                        <p
                            role={searchFailed ? 'alert' : 'status'}
                            className="text-body2-medium text-gray-6 text-center break-keep">
                            {searchFailed ||
                                '만남 장소 근처에서 식당을 찾지 못했어요.'}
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
                {restaurantList.map(restaurant => (
                    <RestaurantCard
                        key={restaurant.id}
                        restaurant={restaurant}
                        onClick={onClickRestaurant}
                    />
                ))}
            </div>
        </>
    )
}
