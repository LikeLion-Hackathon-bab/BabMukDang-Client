import { LocationGrayIcon } from '@/assets/icons'
type RestaurantInfo = {
    placeId: string
    placeName: string
    addressName: string
    roadAddressName: string
    phoneNumber: string
    placeUrl?: string
    distance?: string
    categoryGroupCode: string
    categoryGroupName: string
    categoryName: string
    x: number
    y: number
}
export const PostCardFooter = ({
    restaurantInfo
}: {
    restaurantInfo: RestaurantInfo | null
}) => {
    return (
        <div className="shadow-drop-1 rounded-12 flex min-h-72 w-full flex-row items-center gap-12 bg-white pr-12">
            {/* Left: Restaurant Image */}
            <img
                src={restaurantInfo?.placeUrl || ''}
                alt="restaurant"
                className="rounded-l-12 h-72 w-72 shrink-0 self-start object-cover"
            />
            {/* Center: Info */}
            <div className="flex min-w-0 flex-1 flex-col justify-center gap-6 py-8">
                <div className="flex flex-row flex-wrap items-center gap-x-8">
                    <span className="text-body1-bold min-w-0 break-words">
                        {restaurantInfo?.placeName}
                    </span>
                    <span className="text-caption-medium text-gray-3">
                        {restaurantInfo?.categoryGroupName}
                    </span>
                </div>
                <div className="flex w-full flex-row items-start gap-6">
                    {/* Location icon and distance */}
                    <div className="flex shrink-0 flex-row items-end gap-4">
                        <span className="flex items-center">
                            <LocationGrayIcon className="size-16" />
                        </span>
                        <span className="text-caption-medium text-gray-5">
                            {restaurantInfo?.distance}
                        </span>
                    </div>
                    <span className="text-caption-medium text-gray-6 min-w-0 break-words">
                        {restaurantInfo?.roadAddressName}
                    </span>
                </div>
            </div>
        </div>
    )
}
