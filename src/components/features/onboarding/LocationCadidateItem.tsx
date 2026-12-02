import { ModifyIcon } from '@/assets/icons'
import { pressable } from '@/lib/pressable'
import { PlaceTypeChip } from './PlaceTypeChip'

export function LocationCadidateItem({
    location,
    onClick
}: {
    location: any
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
                    <h2 className="text-body1-medium text-black">
                        {location.placeName}
                        <PlaceTypeChip location={location} />
                    </h2>
                    {/* 지도에서 고른 후보는 이름이 곧 주소라 한 번만 보인다(CE-08) */}
                    {location.address &&
                        location.address !== location.placeName && (
                            <p className="text-caption-10 text-gray-500">
                                {location.address}
                            </p>
                        )}
                </div>
                <div className="flex items-center">
                    <ModifyIcon />
                </div>
            </div>
        </div>
    )
}
