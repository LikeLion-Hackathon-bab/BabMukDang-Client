import { ModifyIcon } from '@/assets/icons'
import { pressable } from '@/lib/pressable'
import type { PlaceRef } from '@/lib/placeRef'
import { ResolvedPlaceText } from '@/components/shared/ResolvedPlace'
import { PlaceTypeChip } from './PlaceTypeChip'

export interface LocationCandidateView {
    id: string
    /** 서버가 준 글자(사용자 검색어, '지도에서 고른 위치'). 카카오에서 못 찾으면 이것을 보인다 */
    label: string
    ref: PlaceRef
    placeType?: { key?: string; label?: unknown }
    isSelected?: boolean
}

export function LocationCadidateItem({
    location,
    onClick
}: {
    location: LocationCandidateView
    onClick: () => void
}) {
    return (
        <div
            className={`rounded-12 cursor-pointer p-16 transition-colors ${
                location.isSelected ? 'bg-primary-main' : 'bg-white'
            }`}
            {...pressable(onClick, { selected: Boolean(location.isSelected) })}>
            <div className="flex items-center justify-between">
                <div className="flex-1">
                    <ResolvedPlaceText
                        placeRef={location.ref}
                        label={location.label}
                        after={<PlaceTypeChip location={location} />}
                    />
                </div>
                <div className="flex items-center">
                    <ModifyIcon />
                </div>
            </div>
        </div>
    )
}
