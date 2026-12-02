import { HeartDefaultIcon, HeartFilledIcon } from '@/assets/icons'
import { pressable } from '@/lib/pressable'
import { PlaceTypeChip } from './PlaceTypeChip'

// 지도 클릭 후보는 '새로운 위치 (위도, 경도)'라는 임시 이름이 붙는다. 그때는 주소만 보인다
const isGeneratedName = (name?: string) =>
    !name || name.startsWith('새로운 위치')

export function LocationVoteItem({
    location,
    handleLocationSelect,
    isSelected,
    voteCount
}: {
    location: {
        id: string
        address: string
        placeName?: string
        placeType?: { label?: unknown }
    }
    handleLocationSelect: (id: string) => void
    isSelected: boolean
    // 표 수(location-vote-updated). 모르면 표시하지 않는다
    voteCount?: number
}) {
    // 검색으로 넣은 후보는 장소 이름을 앞에, 주소를 아래에(16번 관찰: 같은 주소 후보를 구별할 수 없음, F51)
    const title = isGeneratedName(location.placeName)
        ? location.address
        : location.placeName
    const subtitle =
        title !== location.address && location.address
            ? location.address
            : undefined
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
                <div className="min-w-0 flex-1 break-words">
                    <h2 className="text-body1-medium text-black">
                        {title}
                        <PlaceTypeChip location={location} />
                    </h2>
                    {subtitle && (
                        <p className="text-caption-medium text-gray-5 mt-4">
                            {subtitle}
                        </p>
                    )}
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
