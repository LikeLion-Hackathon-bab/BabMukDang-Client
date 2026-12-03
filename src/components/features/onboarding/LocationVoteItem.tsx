import { HeartDefaultIcon, HeartFilledIcon } from '@/assets/icons'
import { pressable } from '@/lib/pressable'
import type { PlaceRef } from '@/lib/placeRef'
import { ResolvedPlaceText } from '@/components/shared/ResolvedPlace'
import { PlaceTypeChip } from './PlaceTypeChip'

export function LocationVoteItem({
    location,
    handleLocationSelect,
    isSelected,
    voteCount
}: {
    location: {
        id: string
        label: string
        ref: PlaceRef
        placeType?: { label?: unknown }
    }
    handleLocationSelect: (id: string) => void
    isSelected: boolean
    // 표 수(location-vote-updated). 모르면 표시하지 않는다
    voteCount?: number
}) {
    // 이름은 카카오에서 다시 찾아 보이고, 주소를 아래에(F51). 못 찾으면 저장된 글자와 카카오맵 링크(C-KP1)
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
                    <ResolvedPlaceText
                        placeRef={location.ref}
                        label={location.label}
                        after={<PlaceTypeChip location={location} />}
                    />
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
