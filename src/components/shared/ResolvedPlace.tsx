import { useResolvedPlace, type ResolveStatus } from '@/hooks/useResolvedPlace'
import { placeLinkOf, type PlaceRef, type ResolvedPlace } from '@/lib/placeRef'
import { SkeletonBlock } from './Skeleton'

// 저장된 장소 참조를 화면에서 다시 찾아 보인다(C-KP1).
// 먼저 서버가 준 글자(label)를 보이고, 찾으면 카카오 이름·주소로 채운다.
// 못 찾으면(가게 이전·폐업·이름 변경) 글자와 카카오맵 링크만 둔다. 오류가 아니라 흔한 일이다.

/** 이름 자리에 쓸 글자: 찾았으면 카카오 이름, 아니면 저장된 글자 */
export const placeTitle = (
    label: string | undefined,
    place: ResolvedPlace | undefined
) => place?.name || label || '장소'

export function PlaceLatestLink({
    placeRef,
    className = ''
}: {
    placeRef: PlaceRef | null | undefined
    className?: string
}) {
    const href = placeLinkOf(placeRef)
    if (!href) return null
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={e => e.stopPropagation()}
            aria-label="카카오맵에서 최신 정보 확인 (새 창)"
            className={`text-caption-medium text-gray-6 border-gray-2 relative z-10 inline-flex min-h-32 items-center rounded-full border bg-white px-10 before:absolute before:inset-x-0 before:-inset-y-7 before:content-[''] ${className}`}>
            카카오맵에서 최신 정보 확인
        </a>
    )
}

/** 주소 줄: 찾는 중이면 회색 덩어리, 찾았으면 주소, 못 찾았으면 카카오맵 링크 */
export function PlaceSubline({
    status,
    place,
    placeRef,
    hideAddressEqualTo
}: {
    status: ResolveStatus
    place?: ResolvedPlace
    placeRef: PlaceRef | null | undefined
    hideAddressEqualTo?: string
}) {
    if (status === 'loading')
        return (
            <>
                <SkeletonBlock className="mt-4 h-12 w-160" />
                <span className="sr-only">장소 정보를 불러오는 중…</span>
            </>
        )
    if (status === 'found') {
        if (!place?.address || place.address === hideAddressEqualTo) return null
        return (
            <p className="text-caption-medium text-gray-6">{place.address}</p>
        )
    }
    if (status === 'missing' || status === 'error')
        return (
            <PlaceLatestLink
                placeRef={placeRef}
                className="mt-4"
            />
        )
    return null
}

/** 이름 + 주소 줄을 한 번에(목록 한 줄) */
export function ResolvedPlaceText({
    placeRef,
    label,
    titleClassName = 'text-body1-medium text-black',
    after
}: {
    placeRef: PlaceRef | null | undefined
    label?: string
    titleClassName?: string
    after?: React.ReactNode
}) {
    const { status, place } = useResolvedPlace(placeRef)
    const title = placeTitle(label, place)
    return (
        <>
            <h2 className={titleClassName}>
                {title}
                {after}
            </h2>
            <PlaceSubline
                status={status}
                place={place}
                placeRef={placeRef}
                hideAddressEqualTo={title}
            />
        </>
    )
}
