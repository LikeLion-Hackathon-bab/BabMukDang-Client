// 장소 후보가 식당·카페면 서버가 붙인 식당 종류(예: 초밥·롤)를 이름 옆에 작게 보인다.
// 지하철역·지도에서 고른 위치·옛 서버는 placeType 이 없어 아무것도 그리지 않는다
export function PlaceTypeChip({
    location
}: {
    location: { placeType?: { label?: unknown } }
}) {
    const label = location.placeType?.label
    if (typeof label !== 'string' || !label.trim()) return null
    return (
        <span className="text-caption-medium text-gray-6 bg-gray-1 ml-6 inline-block rounded-full px-6 py-1 align-middle">
            식당 · {label}
        </span>
    )
}
