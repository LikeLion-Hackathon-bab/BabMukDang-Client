import { CallIcon, LocationGrayIcon, ShareIcon } from '@/assets/icons'
import { useAuthStore } from '@/store'
import { FriendProfileList } from '../features/onboarding'
import { COLORS } from '@/constants/colors'
// import { Restaurant } from '@/types/restaurant'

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
    // 약속 장소로 고른 식당이라 서버가 맨 앞에 둔 후보
    pinned?: boolean
}
// place_url 은 카카오 장소 페이지(외부 주소)다. 라우터 Link 대신 <a> 로 열고,
// javascript: 같은 주소가 들어와도 링크가 되지 않게 http(s) 만 받는다.
const externalHttpUrl = (url?: string) => {
    if (!url) return undefined
    try {
        const parsed = new URL(url)
        return parsed.protocol === 'http:' || parsed.protocol === 'https:'
            ? parsed.href
            : undefined
    } catch {
        return undefined
    }
}

interface RestaurantCardProps {
    restaurant: Restaurant
    gps?: any
    onClick: (restaurant: Restaurant) => void
    className?: string
    // 지도 핀과 같은 번호(1부터). 있으면 이름 앞에 '지도에서 보기' 번호 버튼을 둔다(7번)
    order?: number
    onShowOnMap?: (restaurant: Restaurant) => void
    // 지금 지도가 보여 주는 식당
    active?: boolean
}

export function RestaurantCard({
    restaurant,
    onClick,
    className = '',
    order,
    onShowOnMap,
    active = false
}: RestaurantCardProps) {
    const { userId } = useAuthStore()
    const selected = Boolean(restaurant?.selectUsers?.includes(userId!))
    const placeUrl = externalHttpUrl(restaurant.place_url)
    return (
        // 카드 전체를 누르는 범위는 이름 버튼의 ::after가 덮는다(카드 안 '식당 정보 보러 가기' 링크와 겹치지 않게 링크는 위층).
        <div
            data-restaurant-id={restaurant.id}
            className={`shadow-drop-1 relative flex w-full cursor-pointer justify-between gap-8 rounded-lg p-12 transition-shadow ${className} ${selected ? 'border-primary-main bg-primary-100 border' : 'bg-white'} ${active ? 'ring-gray-8 ring-2' : ''}`}>
            <div className="flex min-w-0 flex-1 flex-col gap-11">
                {/* 레스토랑 이름과 카테고리 */}
                <div className="flex flex-wrap items-center gap-x-8 gap-y-2">
                    {/* 번호 버튼은 투표하지 않고 지도만 옮긴다. 카드 전체 투표 범위(::after) 위층에 둔다 */}
                    {order !== undefined && onShowOnMap && (
                        <button
                            type="button"
                            aria-label={`${order}번 ${restaurant.place_name || '이름 없는 식당'} 지도에서 보기`}
                            aria-controls="restaurant-map-canvas"
                            onClick={() => onShowOnMap(restaurant)}
                            className={`relative z-10 -my-10 -mr-8 -ml-10 flex size-44 shrink-0 items-center justify-center`}>
                            <span
                                aria-hidden="true"
                                className={`flex size-24 items-center justify-center rounded-full text-[12px] leading-none font-semibold ${active ? 'bg-gray-8 text-white' : selected ? 'bg-primary-main text-white' : 'border-gray-3 text-gray-7 border bg-white'}`}>
                                {order}
                            </span>
                        </button>
                    )}
                    <button
                        type="button"
                        aria-pressed={selected}
                        aria-label={
                            restaurant.place_name ? undefined : '이름 없는 식당'
                        }
                        onClick={() => onClick(restaurant)}
                        className="text-body1-bold min-w-0 text-left break-words text-black after:absolute after:inset-0 after:rounded-lg after:content-['']">
                        {restaurant.place_name}
                    </button>
                    {restaurant.pinned && (
                        <span className="text-caption-medium text-primary-700 bg-primary-100 shrink-0 rounded-full px-6 py-1">
                            약속 장소
                        </span>
                    )}
                    <span className="text-caption-medium text-gray-3 shrink-0">
                        {restaurant.category_name?.split(' > ').pop() ||
                            restaurant.category_group_name}
                    </span>
                </div>

                {/* 위치와 전화번호 정보 */}
                <div className="flex flex-col items-baseline gap-6">
                    {/* 위치 정보 */}
                    <div className="flex min-w-0 items-start gap-3">
                        <LocationGrayIcon className="shrink-0" />
                        {/* 카카오 distance는 문자열(m). 비었거나(공백뿐 포함) 숫자가 아니면 표시하지 않는다(12번 D-F1, C-F10b).
                            Number('  ')는 0이라 trim 없이 검사하면 parseInt 가 NaN 을 내 'NaNkm'이 보였다.
                            예전에는 gps 조건과 distance 조건이 각각 같은 거리를 그려 '85m 85m'이 됐다. */}
                        {restaurant?.distance?.trim() &&
                            Number.isFinite(Number(restaurant.distance)) && (
                                <span className="text-caption-medium text-gray-5 shrink-0">
                                    {formatDistance(restaurant.distance)}{' '}
                                </span>
                            )}
                        <span className="text-caption-medium text-gray-5 min-w-0 break-words">
                            {restaurant.road_address_name ||
                                restaurant.address_name}
                        </span>
                    </div>

                    {/* 전화번호 */}
                    {restaurant.phone && (
                        <div className="flex items-center gap-2">
                            <CallIcon />
                            <span className="text-caption-medium text-gray-5">
                                {restaurant.phone}
                            </span>
                        </div>
                    )}
                    {/* 링크 */}
                    {placeUrl && (
                        <a
                            href={placeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="relative z-10 flex min-h-24 items-center gap-2">
                            <ShareIcon
                                strokecolor={COLORS.gray5}
                                className="size-16"
                            />
                            <span className="text-caption-medium text-gray-5">
                                식당 정보 보러 가기
                            </span>
                        </a>
                    )}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                <FriendProfileList
                    selectedUsers={restaurant.selectUsers || []}
                />
            </div>
        </div>
    )
}

// 거리를 미터 단위로 포맷팅하는 함수
const formatDistance = (distance: string) => {
    const dist = parseInt(distance)
    if (dist < 1000) {
        return `${dist}m`
    } else {
        return `${(dist / 1000).toFixed(1)}km`
    }
}
