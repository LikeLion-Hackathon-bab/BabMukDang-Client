import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

import { useHeader, useKakaoMap } from '@/hooks'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'
import {
    primaryAction,
    secondaryAction
} from '@/components/features/recommend/recommendLinks'
import { buttonClass } from '@/components/shared/buttonStyle'

interface Place {
    id: string
    place_name: string
    category_name: string
    address_name: string
    road_address_name: string
    place_url: string
    distance: string
}

type Geo =
    | { state: 'pending' }
    | { state: 'ok'; x: number; y: number }
    | { state: 'denied' | 'unavailable' }

type Search =
    | { state: 'idle' }
    | { state: 'loading' }
    | { state: 'done'; places: Place[] }
    | { state: 'empty' }
    | { state: 'error' }

const GEO_TIMEOUT_MS = 8_000
const RADIUS_M = 2_000

// 카카오 장소 주소만 링크로 연다(javascript: 등 차단).
const httpUrl = (url?: string) => {
    if (!url) return undefined
    try {
        const u = new URL(url)
        return u.protocol === 'http:' || u.protocol === 'https:'
            ? u.href
            : undefined
    } catch {
        return undefined
    }
}

const formatDistance = (raw?: string) => {
    const n = Number(raw?.trim())
    if (!raw?.trim() || !Number.isFinite(n)) return ''
    return n < 1000 ? `${Math.round(n)}m` : `${(n / 1000).toFixed(1)}km`
}

function useCurrentPosition(): Geo {
    const [geo, setGeo] = useState<Geo>(() =>
        typeof navigator !== 'undefined' && navigator.geolocation
            ? { state: 'pending' }
            : { state: 'unavailable' }
    )
    useEffect(() => {
        if (geo.state !== 'pending') return
        let active = true
        navigator.geolocation.getCurrentPosition(
            pos => {
                if (active)
                    setGeo({
                        state: 'ok',
                        x: pos.coords.longitude,
                        y: pos.coords.latitude
                    })
            },
            err => {
                if (active)
                    setGeo({
                        state: err.code === 1 ? 'denied' : 'unavailable'
                    })
            },
            { timeout: GEO_TIMEOUT_MS, maximumAge: 5 * 60 * 1000 }
        )
        return () => {
            active = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    return geo
}

// 고른 메뉴를 파는 주변 음식점(카카오 장소 검색, FD6).
export function NearbyPlacesPage() {
    const { setTitle, showCenterElement, resetHeader } = useHeader()
    useEffect(() => {
        showCenterElement()
        setTitle('주변 식당 찾기')
        return () => resetHeader()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    // 지도 SDK를 다시 받을 때 훅을 새로 붙인다.
    const [attempt, setAttempt] = useState(0)
    return (
        <NearbyPlaces
            key={attempt}
            onReloadMap={() => setAttempt(n => n + 1)}
        />
    )
}

function NearbyPlaces({ onReloadMap }: { onReloadMap: () => void }) {
    const [params, setParams] = useSearchParams()
    const menu = (params.get('menu') ?? '').trim()
    const [input, setInput] = useState(menu)
    useEffect(() => setInput(menu), [menu])

    const geo = useCurrentPosition()
    const { isLoaded, error: mapError, kakao, createPlaces } = useKakaoMap()
    const [search, setSearch] = useState<Search>({ state: 'idle' })
    // 늦게 온 이전 응답이 새 결과를 덮지 않게 요청마다 번호를 붙인다.
    const requestSeq = useRef(0)

    const runSearch = useCallback(
        (keyword: string) => {
            if (!kakao || !keyword) return
            const places = createPlaces()
            const seq = ++requestSeq.current
            if (!places) {
                setSearch({ state: 'error' })
                return
            }
            setSearch({ state: 'loading' })
            places.keywordSearch(
                keyword,
                (data: Place[], status: string) => {
                    if (seq !== requestSeq.current) return
                    const S = kakao.maps.services.Status
                    if (status === S.OK)
                        setSearch(
                            data.length
                                ? { state: 'done', places: data }
                                : { state: 'empty' }
                        )
                    else if (status === S.ZERO_RESULT)
                        setSearch({ state: 'empty' })
                    else setSearch({ state: 'error' })
                },
                {
                    category_group_code: 'FD6',
                    ...(geo.state === 'ok'
                        ? {
                              x: geo.x,
                              y: geo.y,
                              radius: RADIUS_M,
                              sort: kakao.maps.services.SortBy.DISTANCE
                          }
                        : {})
                }
            )
        },
        [kakao, createPlaces, geo]
    )

    useEffect(() => {
        if (!isLoaded || geo.state === 'pending' || !menu) return
        runSearch(menu)
    }, [isLoaded, geo, menu, runSearch])

    const submit = () => {
        const next = input.trim()
        if (!next) return
        if (next === menu) runSearch(next)
        else setParams({ menu: next }, { replace: true })
    }

    const noLocation = geo.state === 'denied' || geo.state === 'unavailable'

    return (
        <div className="flex w-full min-w-0 flex-col gap-16 px-20 pt-16 pb-120">
            <form
                role="search"
                className="flex flex-col gap-8"
                onSubmit={e => {
                    e.preventDefault()
                    submit()
                }}>
                <label
                    htmlFor="place-menu"
                    className="text-body2-semibold">
                    메뉴 이름
                </label>
                <div className="flex min-w-0 gap-8">
                    <input
                        id="place-menu"
                        type="search"
                        autoComplete="off"
                        value={input}
                        maxLength={30}
                        enterKeyHint="search"
                        placeholder="예: 김치찌개"
                        onChange={e => setInput(e.target.value)}
                        className="rounded-12 border-gray-2 text-body1-medium min-h-48 w-full min-w-0 flex-1 border bg-white px-16 outline-none"
                    />
                    <button
                        type="submit"
                        disabled={!input.trim()}
                        className={`min-h-48 shrink-0 ${buttonClass({
                            color: 'primary',
                            size: 'md',
                            off: !input.trim()
                        })}`}>
                        찾기
                    </button>
                </div>
            </form>

            {geo.state === 'pending' && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    현재 위치를 확인하는 중…
                </p>
            )}
            {noLocation && (
                <p
                    role="status"
                    className="text-caption-medium text-gray-6 break-words">
                    {geo.state === 'denied'
                        ? '위치 권한이 없어 거리순으로 찾지 못했어요.'
                        : '현재 위치를 알 수 없어 거리순으로 찾지 못했어요.'}{' '}
                    지역 이름을 함께 넣어 보세요(예: 강남역 {menu || '김치찌개'}
                    ).
                </p>
            )}

            {mapError && (
                <div className="rounded-12 bg-gray-1 flex flex-col gap-8 p-16">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7">
                        {kakaoMapErrorMessage(mapError)}
                    </p>
                    {mapError !== 'missing-key' && (
                        <button
                            type="button"
                            className={secondaryAction}
                            onClick={onReloadMap}>
                            다시 시도
                        </button>
                    )}
                </div>
            )}

            {!menu && !mapError && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    먹고 싶은 메뉴 이름을 넣고 찾기를 눌러 주세요.
                </p>
            )}
            {search.state === 'loading' && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    주변 식당을 찾는 중…
                </p>
            )}
            {search.state === 'empty' && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6 break-words">
                    {noLocation
                        ? `'${menu}' 파는 식당을 찾지 못했어요. 다른 이름으로 찾아보세요.`
                        : `근처 ${RADIUS_M / 1000}km 안에 '${menu}' 파는 식당이 없어요. 다른 이름으로 찾아보세요.`}
                </p>
            )}
            {search.state === 'error' && (
                <div className="rounded-12 bg-gray-1 flex flex-col gap-8 p-16">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7">
                        식당을 찾지 못했어요. 잠시 후 다시 시도해 주세요.
                    </p>
                    <button
                        type="button"
                        className={secondaryAction}
                        onClick={() => runSearch(menu)}>
                        다시 시도
                    </button>
                </div>
            )}
            {search.state === 'done' && (
                <ul
                    aria-label={`'${menu}' 파는 식당`}
                    className="flex flex-col gap-10">
                    {search.places.map(place => (
                        <PlaceCard
                            key={place.id}
                            place={place}
                        />
                    ))}
                </ul>
            )}
            {search.state === 'done' && (
                <a
                    href={`https://map.kakao.com/link/search/${encodeURIComponent(menu)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`카카오맵에서 '${menu}' 더 찾아보기 (새 창)`}
                    className={primaryAction}>
                    카카오맵에서 더 찾아보기
                </a>
            )}
        </div>
    )
}

function PlaceCard({ place }: { place: Place }) {
    const url = httpUrl(place.place_url)
    const distance = formatDistance(place.distance)
    const name = place.place_name || '이름 없는 식당'
    return (
        <li className="rounded-12 shadow-drop-1 flex min-w-0 flex-col gap-6 bg-white p-12">
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-8 gap-y-2">
                <h3 className="text-body1-bold min-w-0 break-words text-black">
                    {name}
                </h3>
                <span className="text-caption-medium text-gray-3 min-w-0 break-words">
                    {place.category_name?.split(' > ').pop()}
                </span>
            </div>
            <p className="text-caption-medium text-gray-5 min-w-0 break-words">
                {distance && <span className="mr-4">{distance}</span>}
                {place.road_address_name || place.address_name}
            </p>
            {url && (
                <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${name} 카카오맵에서 보기 (새 창)`}
                    className="text-caption-medium text-primary-main flex min-h-44 items-center self-start underline">
                    카카오맵에서 보기
                </a>
            )}
        </li>
    )
}
