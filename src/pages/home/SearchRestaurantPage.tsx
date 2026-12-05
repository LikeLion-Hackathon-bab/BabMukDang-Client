import exifr from 'exifr'
import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'

import { useArticleStore } from '@/store'
import { RestaurantCard, SearchInput } from '@/components'
import { useBottomNav, useKakaoMap } from '@/hooks'
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'
import { createLatestGuard } from '@/lib/latestRequest'
import { useUploadArticle } from '@/query'
import { useAuthStore } from '@/store'
import { isUploadFileError } from '@/apis/upload'
import { refFromDoc } from '@/lib/placeRef'
import { buttonClass } from '@/components/shared/buttonStyle'

interface Place {
    id: string
    place_name: string
    category_name: string
    category_group_code: string
    category_group_name: string
    address_name: string
    road_address_name: string
    phone: string
    place_url: string
    x: string
    y: string
    distance: string
}
interface PlaceSearch {
    keywordSearch: (
        keyword: string,
        callback: (data: Place[], status: string) => void,
        options: object
    ) => void
    categorySearch: (
        category: string,
        callback: (data: Place[]) => void,
        options: object
    ) => void
}
export function SearchRestaurantPage() {
    const { image, setRestaurant, draft } = useArticleStore()
    const gps = useRef<{ longitude?: number; latitude?: number } | null>(null)
    const [restaurants, setRestaurants] = useState<Place[]>([])
    // 검색 결과가 없거나 검색이 실패하면 빈 목록 대신 이유를 보여 준다(CE-25).
    const [searchNotice, setSearchNotice] = useState('')
    const [selectedRestaurant, setSelectedRestaurant] = useState<Place | null>(
        null
    )
    const { isLoaded, error: mapError, kakao, createPlaces } = useKakaoMap()
    // 검색을 연달아 하면 먼저 보낸 요청이 늦게 올 수 있다. 마지막 요청의 응답만 화면에 넣는다.
    const searchGuard = useRef(createLatestGuard())
    // 새 목록에 없는 식당은 선택을 푼다. 화면에 안 보이는 식당이 고른 채로 남아 그대로 게시되지 않게.
    // 결과는 검색을 시작한 때의 함수로 돌아오므로 지금 고른 식당은 ref 로 읽는다.
    const selectedRef = useRef<Place | null>(null)
    // 지금 보이는 목록을 찾은 검색어(사진 위치 주변 목록이면 빈 값). 글에는 이 검색어를 남겨 다시 찾는다
    const shownQueryRef = useRef('')
    const pendingQueryRef = useRef('')
    // 친구들에게 보일 식당 이름(선택). 카카오 이름을 미리 채우지 않는다(C-KP1)
    // 밥약에서 이어 왔으면 밥약 식당 이름으로 시작한다(D-01)
    const [label, setLabel] = useState(draft?.restaurantLabel ?? '')
    // 밥약에서 고른 식당. 검색해서 다른 식당을 고르면 그쪽으로 바뀐다
    const [meetingPlace, setMeetingPlace] = useState(draft?.restaurant ?? null)
    // 사진 위치 주변 목록에서 골랐다(검색어가 없어 나중에 이름을 다시 찾을 수 없다)
    const [pickedNearby, setPickedNearby] = useState(false)
    // 식당 없이 올리기(D-03). 집밥·학식·편의점처럼 고를 식당이 없을 때. 서버는 식당을 선택으로 받는다
    const [noRestaurant, setNoRestaurant] = useState(false)
    const chooseNoRestaurant = () => {
        const next = !noRestaurant
        setNoRestaurant(next)
        if (!next) {
            // 다시 끄면 밥약 식당으로 돌아간다(검색해 고른 식당은 켤 때 이미 풀었다)
            const fromMeeting = draft?.restaurant ?? null
            setMeetingPlace(fromMeeting)
            if (fromMeeting)
                setRestaurant({
                    ...fromMeeting,
                    label: label.trim() || undefined
                })
            return
        }
        setMeetingPlace(null)
        selectedRef.current = null
        setSelectedRestaurant(null)
        setRestaurant(null)
    }
    const showResults = (list: Place[]) => {
        shownQueryRef.current = pendingQueryRef.current
        setRestaurants(list)
        const selected = selectedRef.current
        if (selected && !list.some(place => place.id === selected.id)) {
            selectedRef.current = null
            setSelectedRestaurant(null)
            setRestaurant(null)
        }
    }
    const getGps = async () => {
        // 사진 위치를 읽는 동안 사용자가 검색하면 그 검색이 이긴다. 그래서 읽기 전에 순번을 받는다.
        const isLatest = searchGuard.current.next()
        try {
            const result = await exifr.parse(image as File, { gps: true })
            gps.current = result
            if (!isLatest()) return
            if (result.latitude && result.longitude && isLoaded) {
                pendingQueryRef.current = ''
                places.current = createPlaces()
                places.current?.categorySearch(
                    'FD6',
                    data => {
                        if (!isLatest()) return
                        showResults(data)
                    },
                    {
                        x: result.longitude,
                        y: result.latitude,
                        radius: 1000,
                        sort: kakao.maps.services.SortBy.DISTANCE
                    }
                )
            }
        } catch (err) {
            console.error('EXIF parsing error:', err)
        }
    }

    const places = useRef<PlaceSearch | null>(null)
    // 화면을 떠나면 아직 오지 않은 검색 응답은 버린다.
    useEffect(() => () => searchGuard.current.cancel(), [])
    useEffect(() => {
        if (!image || !isLoaded) return
        getGps()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [image, isLoaded])

    const handleSearch = (searchKeyword: string) => {
        if (!searchKeyword.trim()) {
            // 아직 오지 않은 이전 검색 응답은 버린다.
            searchGuard.current.cancel()
            setSearchNotice('')
            // 빈 검색어는 사진 위치 주변 식당 목록으로 되돌린다.
            if (gps.current?.longitude && gps.current?.latitude) {
                getGps()
            }
            return
        }
        if (!isLoaded) return
        places.current = createPlaces()
        const isLatest = searchGuard.current.next()
        places.current?.keywordSearch(
            searchKeyword,
            (data, status) => {
                if (!isLatest()) return
                pendingQueryRef.current = searchKeyword.trim()
                if (status === kakao.maps.services.Status.OK) {
                    showResults(data)
                    setSearchNotice('')
                } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
                    showResults([])
                    setSearchNotice(
                        '검색 결과가 없어요. 다른 이름으로 검색해 보세요.'
                    )
                } else {
                    showResults([])
                    setSearchNotice(
                        '음식점을 검색하지 못했어요. 잠시 후 다시 검색해 주세요.'
                    )
                }
            },
            {
                category_group_code: 'FD6',
                x: gps.current?.longitude ? gps.current?.longitude : null,
                y: gps.current?.latitude ? gps.current?.latitude : null,
                sort:
                    gps.current?.longitude && gps.current?.latitude
                        ? kakao.maps.services.SortBy.DISTANCE
                        : null
            }
        )
    }
    const handleSelectRestaurant = (restaurant: Place) => {
        setMeetingPlace(null)
        setNoRestaurant(false)
        selectedRef.current = restaurant
        setSelectedRestaurant(restaurant)
        // 카카오 이름·주소·좌표는 보내지 않는다. 장소 ID·링크와 사용자가 친 검색어, 사용자가 쓴 이름만(TimeToEat #485)
        const ref = refFromDoc(restaurant, shownQueryRef.current)
        setPickedNearby(!shownQueryRef.current)
        setRestaurant({
            placeId: restaurant.id,
            placeUrl: ref.placeUrl,
            query: ref.query || undefined,
            label: label.trim() || undefined
        })
    }
    const changeLabel = (value: string) => {
        setLabel(value)
        const current = useArticleStore.getState().restaurant
        if (current)
            setRestaurant({ ...current, label: value.trim() || undefined })
    }

    // 사진을 고른 뒤 올리기 전에 나가면 묻는다(DS-16). 사진 단계로 돌아가는 건 묻지 않는다.
    const leaveGuard = useLeaveGuard(Boolean(image), { allowTo: ['/upload'] })
    const { showBottomNav, hideBottomNav } = useBottomNav()
    useEffect(() => {
        // 지난 글에서 고른 식당이 남지 않게 한다. 밥약 식당이 있으면 그것으로 시작한다
        setRestaurant(
            meetingPlace
                ? { ...meetingPlace, label: label.trim() || undefined }
                : null
        )
        hideBottomNav()
        return () => {
            showBottomNav()
        }
    }, [])
    // 새로 고침하거나 주소로 바로 들어오면 고른 사진이 없다. 게시할 수 없는 화면 대신 홈으로 보낸다.
    if (!image)
        return (
            <Navigate
                to="/"
                replace
            />
        )
    return (
        <div className="relative flex h-full w-full flex-col overflow-y-auto pt-16">
            {leaveGuard.dialog}
            <div className="inset-x-app fixed top-66 px-20">
                <SearchInput
                    handleSearch={handleSearch}
                    placeholder="음식점 이름을 검색해 주세요."
                />
            </div>
            {/* 검색 결과 */}
            <div className="mt-53 flex flex-col items-center gap-10">
                {mapError && (
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-6 px-20 text-center">
                        {kakaoMapErrorMessage(mapError)}
                    </p>
                )}
                {searchNotice && (
                    <p
                        role="status"
                        className="text-body2-medium text-gray-6 px-20 text-center">
                        {searchNotice}
                    </p>
                )}
                {meetingPlace && (
                    <div className="w-full">
                        <div className="rounded-12 bg-primary-100 border-primary-main flex flex-col gap-4 border-1 p-16">
                            <span className="text-caption-medium text-primary-700">
                                밥약에서 고른 식당
                            </span>
                            <span className="text-body1-semibold break-keep text-black">
                                {label.trim() || '밥약 식당'}
                            </span>
                            <span className="text-caption-medium text-gray-6 break-keep">
                                다른 곳에서 먹었다면 위에서 검색해 골라 주세요.
                            </span>
                        </div>
                    </div>
                )}
                <div className="w-full">
                    <button
                        type="button"
                        aria-pressed={noRestaurant}
                        onClick={chooseNoRestaurant}
                        className={`rounded-12 flex min-h-56 w-full flex-col items-start justify-center gap-2 px-16 py-10 text-left ${
                            noRestaurant
                                ? 'bg-primary-100 border-primary-main border-1'
                                : 'border-gray-2 border-1 bg-white'
                        }`}>
                        <span className="text-body1-semibold text-black">
                            식당 없이 올리기
                        </span>
                        <span className="text-caption-medium text-gray-6 break-keep">
                            집밥·학식·편의점처럼 고를 식당이 없을 때
                        </span>
                    </button>
                </div>
                {restaurants.map(restaurant => (
                    <RestaurantCard
                        key={restaurant.id}
                        restaurant={{ ...restaurant, selectUsers: [] }}
                        gps={gps}
                        onClick={() => handleSelectRestaurant(restaurant)}
                        className={`${
                            selectedRestaurant?.id === restaurant.id
                                ? 'bg-primary-100 border-primary-main border-1'
                                : 'bg-white'
                        }`}
                    />
                ))}
            </div>
            {(selectedRestaurant || meetingPlace) && (
                <div className="mt-16 mb-120 flex flex-col gap-6 px-20">
                    <label
                        htmlFor="article-restaurant-label"
                        className="text-body2-semibold text-black">
                        친구들에게 보일 식당 이름 (선택)
                    </label>
                    <input
                        id="article-restaurant-label"
                        autoComplete="off"
                        enterKeyHint="done"
                        value={label}
                        maxLength={40}
                        onChange={e => changeLabel(e.target.value)}
                        placeholder="예: 회사 앞 국밥집"
                        aria-describedby={
                            pickedNearby ? 'article-label-hint' : undefined
                        }
                        className="rounded-8 border-gray-2 text-body1-medium min-h-44 border bg-white px-12"
                    />
                    {pickedNearby && (
                        <p
                            id="article-label-hint"
                            className="text-caption-medium text-gray-6 break-keep">
                            주변 목록에서 고른 식당은 이름을 다시 찾을 수
                            없어요. 친구들에게 보일 이름을 적어 주세요. 비워
                            두면 카카오맵 링크만 보여요.
                        </p>
                    )}
                </div>
            )}
            <div className="inset-x-app fixed bottom-40 px-20">
                <UploadButton
                    hasRestaurant={
                        Boolean(selectedRestaurant || meetingPlace) ||
                        noRestaurant
                    }
                    onPosted={leaveGuard.release}
                />
            </div>
        </div>
    )
}

function UploadButton({
    hasRestaurant,
    onPosted
}: {
    hasRestaurant: boolean
    onPosted: () => void
}) {
    const { image, buildRequest, clearImage } = useArticleStore()
    const { userId } = useAuthStore()
    const navigate = useNavigate()
    const cache = useQueryClient()
    const [message, setMessage] = useState('')
    const { mutate: uploadAndPost, isPending } = useUploadArticle(
        () => {
            cache.invalidateQueries()
            // 올린 뒤에는 밥약 초안을 버린다. 다음 글에 지난 태그·식당이 남지 않게
            useArticleStore.getState().setDraft(null)
            onPosted()
            navigate('/', { replace: true })
            // 1단계 기록이 남아 있으므로 사진을 비워 둔다. 뒤로 가면 1단계가 옛 사진 대신 홈으로 보낸다(FL-05)
            clearImage()
        },
        e =>
            setMessage(
                isUploadFileError(e)
                    ? e.message
                    : '사진을 게시하지 못했어요. 다시 시도해 주세요.'
            )
    )
    const submit = () => {
        if (!image || !userId || !buildRequest || !hasRestaurant || isPending)
            return
        setMessage('')
        uploadAndPost({ currentUserId: userId, file: image, buildRequest })
    }
    return (
        <div>
            {message && <p role="alert">{message}</p>}
            <button
                disabled={
                    !image ||
                    !userId ||
                    !buildRequest ||
                    !hasRestaurant ||
                    isPending
                }
                onClick={submit}
                className={`w-full ${buttonClass({
                    size: 'lg',
                    off:
                        !isPending &&
                        (!image || !userId || !buildRequest || !hasRestaurant)
                })}`}>
                {isPending ? '게시 중…' : '게시물 업로드하기'}
            </button>
        </div>
    )
}
