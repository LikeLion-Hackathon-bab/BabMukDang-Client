import { LocationGrayIcon } from '@/assets/icons'
import {
    distanceMeters,
    formatDistance,
    useViewerPosition
} from './useViewerPosition'

// Spring 상세(restaurant)와 피드 요약(restaurant, spring.patch 제안) 둘 다 받을 수 있게 모두 선택값이다.
export type PostRestaurant = {
    placeId?: string | null
    placeName?: string | null
    addressName?: string | null
    roadAddressName?: string | null
    placeUrl?: string | null
    distance?: string | number | null
    categoryGroupName?: string | null
    categoryName?: string | null
    x?: number | string | null
    y?: number | string | null
}

// 시안 card_restaurant_pic(1301:5357): 왼쪽 사진, 식당명·분류, 위치 아이콘·거리·주소.
// 카카오 장소 API는 식당 사진을 주지 않으므로 이 게시물 사진을 썸네일로 쓴다.
export const PostCardFooter = ({
    restaurantInfo,
    imageUrl
}: {
    restaurantInfo: PostRestaurant | null
    imageUrl?: string | null
}) => {
    const x = Number(restaurantInfo?.x)
    const y = Number(restaurantInfo?.y)
    const hasCoords =
        Number.isFinite(x) && Number.isFinite(y) && x !== 0 && y !== 0
    const viewer = useViewerPosition(hasCoords && !restaurantInfo?.distance)
    if (!restaurantInfo?.placeName) return null

    const given = Number(restaurantInfo.distance)
    const distance =
        restaurantInfo.distance != null && Number.isFinite(given)
            ? formatDistance(given)
            : viewer && hasCoords
              ? formatDistance(distanceMeters(viewer, { lat: y, lng: x }))
              : ''
    const address =
        restaurantInfo.roadAddressName || restaurantInfo.addressName || ''
    const category =
        restaurantInfo.categoryName?.split(' > ').pop() ||
        restaurantInfo.categoryGroupName ||
        ''

    return (
        <section
            aria-label={`식당 ${restaurantInfo.placeName}`}
            className="shadow-drop-1 rounded-12 flex min-h-72 w-full flex-row items-center gap-12 overflow-hidden bg-white pr-12">
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-72 w-72 shrink-0 self-stretch object-cover"
                />
            ) : (
                <div
                    aria-hidden
                    className="bg-gray-1 h-72 w-72 shrink-0 self-stretch"
                />
            )}
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-6 py-8">
                <p className="flex min-w-0 flex-row flex-wrap items-baseline gap-x-8">
                    <span className="text-body1-bold min-w-0 break-words text-black">
                        {restaurantInfo.placeName}
                    </span>
                    {category && (
                        <span className="text-caption-medium text-gray-3">
                            {category}
                        </span>
                    )}
                </p>
                {(distance || address) && (
                    <p className="flex w-full min-w-0 flex-row items-start gap-4">
                        <LocationGrayIcon className="size-16 shrink-0" />
                        {distance && (
                            <span className="text-caption-medium text-gray-5 shrink-0">
                                {distance}
                            </span>
                        )}
                        {address && (
                            <span className="text-caption-medium text-gray-6 min-w-0 break-words">
                                {address}
                            </span>
                        )}
                    </p>
                )}
            </div>
        </section>
    )
}
