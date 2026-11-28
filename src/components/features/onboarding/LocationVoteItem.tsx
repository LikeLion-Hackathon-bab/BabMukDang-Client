import { HeartDefaultIcon, HeartFilledIcon } from '@/assets/icons'
import { pressable } from '@/lib/pressable'

export function LocationVoteItem({
    location,
    handleLocationSelect,
    isSelected,
    voteCount
}: {
    location: any
    handleLocationSelect: (id: string) => void
    isSelected: boolean
    // 표 수(location-vote-updated). 모르면 표시하지 않는다
    voteCount?: number
}) {
    return (
        <div
            className={`rounded-12 shadow-drop-1 cursor-pointer p-16 ${
                isSelected
                    ? 'bg-primary-100 border-primary-main border'
                    : 'bg-white'
            }`}
            {...pressable(() => handleLocationSelect(location.id), {
                selected: isSelected
            })}>
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <h3 className="text-body1-medium text-black">
                        {location.address}
                    </h3>
                    {/* <p className="text-sm text-gray-500">
                        {location.placeName}
                    </p> */}
                </div>
                <div className="flex items-center gap-6">
                    {voteCount !== undefined && (
                        <span className="text-caption-medium text-gray-5">
                            {voteCount}표
                        </span>
                    )}
                    {isSelected ? (
                        <HeartFilledIcon aria-hidden="true" />
                    ) : (
                        <HeartDefaultIcon aria-hidden="true" />
                    )}
                </div>
            </div>
        </div>
    )
}
