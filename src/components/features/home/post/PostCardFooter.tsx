import { LocationGrayIcon } from '@/assets/icons'
import { SkeletonBlock } from '@/components/shared/Skeleton'
import { PlaceLatestLink } from '@/components/shared/ResolvedPlace'
import { useResolvedPlace } from '@/hooks/useResolvedPlace'
import type { PlaceRef } from '@/lib/placeRef'
import {
    distanceMeters,
    formatDistance,
    useViewerPosition
} from './useViewerPosition'

// 글에 붙인 식당(TimeToEat #485, C-KP1). 서버는 카카오 이름·주소·좌표를 갖고 있지 않다.
// placeId·placeUrl 과 사용자가 친 검색어(query), 사용자가 쓴 이름(label)만 온다.
export type PostRestaurant = {
    placeId?: string | null
    placeUrl?: string | null
    query?: string | null
    label?: string | null
}

export const postRestaurantRef = (
    r: PostRestaurant | null | undefined
): PlaceRef | undefined => {
    if (!r?.placeId) return undefined
    return {
        placeId: r.placeId,
        placeUrl: r.placeUrl ?? undefined,
        query: r.query ?? undefined,
        // 글 식당은 음식점 분류(FD6)로만 찾았다. 같은 조건으로 다시 찾으면 맞을 확률이 높다
        group: 'FD6'
    }
}

// 시안 card_restaurant_pic(1301:5357): 왼쪽 사진, 식당명·분류, 위치 아이콘·거리·주소.
// 카카오 장소 API는 식당 사진을 주지 않으므로 이 게시물 사진을 썸네일로 쓴다.
// 이름·분류·주소는 화면이 카카오에서 다시 찾는다. 못 찾으면 사용자가 쓴 이름과 카카오맵 링크.
export const PostCardFooter = ({
    restaurantInfo,
    imageUrl
}: {
    restaurantInfo: PostRestaurant | null
    imageUrl?: string | null
}) => {
    const ref = postRestaurantRef(restaurantInfo)
    const { status, place } = useResolvedPlace(ref?.query ? ref : undefined)
    const viewer = useViewerPosition(!!place)
    if (!ref) return null

    const name = place?.name || restaurantInfo?.label || ''
    const distance =
        viewer && place ? formatDistance(distanceMeters(viewer, place)) : ''
    const address = place?.address || ''
    const category = place?.categoryName?.split(' > ').pop() || ''
    const loading = status === 'loading'

    return (
        <section
            aria-label={name ? `식당 ${name}` : '식당'}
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
                {name ? (
                    <p className="flex min-w-0 flex-row flex-wrap items-baseline gap-x-8">
                        <span className="text-body1-bold min-w-0 break-words text-black">
                            {name}
                        </span>
                        {category && (
                            <span className="text-caption-medium text-gray-3">
                                {category}
                            </span>
                        )}
                    </p>
                ) : loading ? (
                    <SkeletonBlock className="h-16 w-120" />
                ) : (
                    <p className="text-body1-bold text-black">식당</p>
                )}
                {loading ? (
                    <>
                        <SkeletonBlock className="h-12 w-160" />
                        <span className="sr-only">
                            식당 정보를 불러오는 중…
                        </span>
                    </>
                ) : (
                    (distance || address) && (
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
                    )
                )}
                {!place && !loading && (
                    <PlaceLatestLink
                        placeRef={ref}
                        className="self-start"
                    />
                )}
            </div>
        </section>
    )
}
