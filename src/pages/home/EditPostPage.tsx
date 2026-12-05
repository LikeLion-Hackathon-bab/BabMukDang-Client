import { useEffect, useMemo, useRef, useState } from 'react'
import { useLeaveGuard } from '@/components/shared/useLeaveGuard'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'

import type { ArticleDetailResponse, RestaurantInfo } from '@/apis/dto'
import type { ArticleTagResponse } from '@/apis/article'
import { checkPickedFile, checkPickedImageReadable } from '@/apis/upload'
import { RestaurantCard, SearchInput } from '@/components'
import { LoadError } from '@/components/shared/LoadState'
import { useBottomNav, useHeader, useKakaoMap } from '@/hooks'
import { mealTimeMap, mealTimeTextArr, toMealTimeLabel } from '@/constants/post'
import { apiErrorOf } from '@/lib/serverCopy'
import { kakaoMapErrorMessage } from '@/lib/kakaoMapEnv'
import { createLatestGuard } from '@/lib/latestRequest'
import { refFromDoc, type ResolvedPlace } from '@/lib/placeRef'
import { postRestaurantRef } from '@/components/features/home/post/PostCardFooter'
import { useResolvedPlace } from '@/hooks/useResolvedPlace'
import { useArticleTags, useEditArticle, useGetArticle } from '@/query'
import { canChangePhotoAndMeal, editErrorCopy } from '@/lib/articleEdit'
import { useFriendMeals } from '@/query/friendsQuery'
import { useAuthStore } from '@/store'
import { buttonClass } from '@/components/shared/buttonStyle'

const CLOSED_BY_FRIEND = new Set(['DECLINED', 'REMOVED'])

type Place = {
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

// 카카오 이름·주소·좌표는 보내지 않는다. 장소 ID·링크와 사용자가 친 검색어만(TimeToEat #485, C-KP1)
const toRestaurantInfo = (p: Place, query: string): RestaurantInfo => {
    const ref = refFromDoc(p, query)
    return {
        placeId: p.id,
        placeUrl: ref.placeUrl,
        query: ref.query || undefined
    }
}

export function EditPostPage() {
    const { postId } = useParams()
    const articleId = Number(postId)
    const { userId } = useAuthStore()
    const { setTitle, resetHeader } = useHeader()
    const { hideBottomNav, resetBottomNav } = useBottomNav()
    useEffect(() => {
        setTitle('게시물 고치기')
        hideBottomNav()
        return () => {
            resetHeader()
            resetBottomNav()
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // 다시 불러온 이유(409). 새 version 으로 폼이 다시 마운트돼도 안내가 남게 여기에 둔다
    const [reloadNotice, setReloadNotice] = useState<string | null>(null)
    const {
        data: article,
        isLoading,
        error,
        refetch: refetchArticle
    } = useGetArticle(articleId)
    const {
        data: tags,
        isLoading: tagsLoading,
        error: tagsError,
        refetch: refetchTags
    } = useArticleTags(articleId)

    if (isLoading || tagsLoading)
        return (
            <p
                role="status"
                className="text-body2-medium text-gray-5 px-20 pt-40 text-center">
                게시물을 불러오는 중…
            </p>
        )
    if (error || tagsError || !article || !tags)
        return (
            <div className="px-20 pt-40">
                <LoadError
                    text={
                        apiErrorOf(error).status === 404
                            ? '게시물을 찾을 수 없어요. 삭제됐을 수 있어요.'
                            : '게시물을 불러오지 못했어요.'
                    }
                    onRetry={() => {
                        refetchArticle()
                        refetchTags()
                    }}
                />
            </div>
        )
    // 남의 글 주소로 들어오면 글 화면으로 돌려보낸다(서버도 403)
    if (Number(userId) !== article.authorId)
        return (
            <Navigate
                to={`/post/${articleId}`}
                replace
            />
        )
    return (
        <EditForm
            // 새로 받은 version 이면 입력을 서버 값으로 다시 채운다(409 뒤 다시 불러오기)
            key={`${article.articleId}-${article.version ?? 0}`}
            article={article}
            tags={tags}
            notice={reloadNotice}
            onClearNotice={() => setReloadNotice(null)}
            onReload={notice => {
                setReloadNotice(notice)
                refetchArticle()
                refetchTags()
            }}
        />
    )
}

function EditForm({
    article,
    tags,
    notice,
    onClearNotice,
    onReload
}: {
    article: ArticleDetailResponse
    tags: ArticleTagResponse[]
    notice: string | null
    onClearNotice: () => void
    onReload: (notice: string) => void
}) {
    const navigate = useNavigate()
    const windowOpen = canChangePhotoAndMeal(article.createdAt)
    const isPrivate = article.visibility === 'PRIVATE'

    // 사진
    const [newPhoto, setNewPhoto] = useState<{
        file: File
        method: 'ALBUM' | 'CAMERA'
    } | null>(null)
    const [preview, setPreview] = useState<string | null>(null)
    const albumRef = useRef<HTMLInputElement>(null)
    useEffect(() => {
        if (!newPhoto) {
            setPreview(null)
            return
        }
        const url = URL.createObjectURL(newPhoto.file)
        setPreview(url)
        return () => URL.revokeObjectURL(url)
    }, [newPhoto])
    const [message, setMessage] = useState<string | null>(notice)
    const onPickPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0]
        if (!file) return
        try {
            checkPickedFile(file)
            await checkPickedImageReadable(file)
        } catch (err) {
            setMessage((err as Error).message)
            return
        }
        setMessage(null)
        setNewPhoto({ file, method: 'ALBUM' })
    }

    // 끼니
    const originalMeal = toMealTimeLabel(article.mealTime)
    const originalMealTime =
        typeof article.mealTime === 'string'
            ? article.mealTime
            : originalMeal
              ? mealTimeMap[originalMeal]
              : '12:00:00'
    const [mealTime, setMealTime] = useState<string>(originalMealTime)
    const mealLabel = toMealTimeLabel(mealTime) ?? '끼니'
    const nextMeal = () => {
        const i = mealTimeTextArr.indexOf(mealLabel)
        const next = mealTimeTextArr[(i + 1) % mealTimeTextArr.length]
        setMealTime(mealTimeMap[next as keyof typeof mealTimeMap])
    }

    // 식당
    const [restaurant, setRestaurant] = useState<RestaurantInfo | null>(
        article.restaurant ?? null
    )
    const [searching, setSearching] = useState(false)
    // 지금 식당 이름·위치는 카카오에서 다시 찾는다(보이기와 검색 기준점에만 쓴다)
    const currentFound = useResolvedPlace(postRestaurantRef(restaurant))

    // 태그: 지금 걸려 있는(대기·수락) 사람
    const activeTagIds = useMemo(
        () =>
            tags
                .filter(t => t.status === 'PENDING' || t.status === 'ACCEPTED')
                .map(t => t.memberId),
        [tags]
    )
    const refusedIds = useMemo(
        () =>
            new Set(
                tags
                    .filter(t => CLOSED_BY_FRIEND.has(t.status))
                    .map(t => t.memberId)
            ),
        [tags]
    )
    const [tagIds, setTagIds] = useState<number[]>(activeTagIds)
    const [pickerOpen, setPickerOpen] = useState(false)
    const { data: friendMeals, isLoading: friendsLoading } = useFriendMeals()
    const friends = (friendMeals?.data ?? []).filter(f => f.memberId > 0)
    const nameOf = (id: number) =>
        friends.find(f => f.memberId === id)?.userName ??
        tags.find(t => t.memberId === id)?.username ??
        String(id)
    const toggleTag = (id: number) =>
        setTagIds(cur =>
            cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id]
        )

    const sameTags =
        tagIds.length === activeTagIds.length &&
        tagIds.every(id => activeTagIds.includes(id))
    const changed =
        Boolean(newPhoto) ||
        mealTime !== originalMealTime ||
        (restaurant?.placeId ?? null) !==
            (article.restaurant?.placeId ?? null) ||
        (restaurant?.label?.trim() || null) !==
            (article.restaurant?.label?.trim() || null) ||
        !sameTags
    // 바꾼 내용이 있으면 나가기 전에 묻는다(DS-16)
    const leaveGuard = useLeaveGuard(changed)

    const { mutate: save, isPending } = useEditArticle()
    const submit = () => {
        if (!changed || isPending) return
        setMessage(null)
        // 옛 409 안내가 다음에 다시 마운트될 때 또 뜨지 않게 지운다
        onClearNotice()
        save(
            {
                articleId: article.articleId,
                version: article.version ?? 0,
                imageUrl: article.imageUrl,
                newPhoto,
                mealTime,
                restaurant,
                taggedMemberIds: tagIds
            },
            {
                onSuccess: res => {
                    leaveGuard.release()
                    navigate(`/post/${article.articleId}`, {
                        replace: true,
                        state: {
                            toast: res.photoChanged
                                ? '고쳤어요. 새 사진으로 메뉴를 다시 찾고 있어요.'
                                : '고쳤어요.'
                        }
                    })
                },
                onError: e => {
                    const copy = editErrorCopy(e)
                    setMessage(copy)
                    if (apiErrorOf(e).code === 'ARTICLE_EDIT_CONFLICT')
                        onReload(copy)
                }
            }
        )
    }

    return (
        <div className="flex flex-col gap-20 pt-16 pb-40">
            {leaveGuard.dialog}
            {/* 사진 */}
            <div className="w-app relative -ml-20 aspect-square bg-gray-200">
                <img
                    src={preview ?? article.imageUrl}
                    alt={preview ? '바꿀 새 사진' : '지금 사진'}
                    className="h-full w-full object-cover"
                />
                {windowOpen && (
                    <div className="absolute right-16 bottom-16 flex gap-8">
                        {newPhoto && (
                            <button
                                type="button"
                                className="text-body2-semibold text-gray-7 min-h-44 rounded-full bg-white/90 px-14"
                                onClick={() => setNewPhoto(null)}>
                                원래 사진으로
                            </button>
                        )}
                        <button
                            type="button"
                            className="text-body2-semibold text-gray-8 min-h-44 rounded-full bg-white/90 px-14"
                            onClick={() => {
                                if (!albumRef.current) return
                                albumRef.current.value = ''
                                albumRef.current.click()
                            }}>
                            사진 바꾸기
                        </button>
                    </div>
                )}
                <input
                    ref={albumRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    data-testid="edit-photo-input"
                    onChange={onPickPhoto}
                />
            </div>
            {newPhoto && (
                <p className="text-body2-medium text-gray-6">
                    사진을 바꾸면 고른 메뉴가 지워지고 새 사진으로 다시 찾아요.
                </p>
            )}
            {!windowOpen && (
                <p className="text-body2-medium text-gray-6">
                    올린 지 24시간이 지나 사진과 끼니는 바꿀 수 없어요. 식당과
                    함께 먹은 친구는 고칠 수 있어요.
                </p>
            )}

            {/* 끼니 */}
            <section
                aria-labelledby="edit-meal"
                className="flex flex-col gap-8">
                <h2
                    id="edit-meal"
                    className="text-body1-bold text-black">
                    끼니
                </h2>
                <div className="flex w-full gap-16">
                    <div className="rounded-12 bg-gray-2 flex w-full items-center justify-center py-8">
                        <span className="text-body1-semibold text-gray-7">
                            {article.mealDate}
                        </span>
                    </div>
                    <button
                        type="button"
                        disabled={!windowOpen}
                        aria-label={`식사 시간 ${mealLabel}, 눌러서 바꾸기`}
                        className="rounded-12 bg-gray-2 flex min-h-44 w-full items-center justify-center py-8 disabled:opacity-60"
                        onClick={nextMeal}>
                        <span className="text-body1-semibold text-gray-7">
                            {mealLabel}
                        </span>
                    </button>
                </div>
            </section>

            {/* 식당 */}
            <section
                aria-labelledby="edit-restaurant"
                className="flex flex-col gap-8">
                <div className="flex items-center justify-between">
                    <h2
                        id="edit-restaurant"
                        className="text-body1-bold text-black">
                        식당
                    </h2>
                    <button
                        type="button"
                        aria-expanded={searching}
                        className="text-body2-semibold text-gray-7 min-h-44 px-4"
                        onClick={() => setSearching(v => !v)}>
                        {searching ? '검색 닫기' : '식당 바꾸기'}
                    </button>
                </div>
                <p className="text-body1-semibold text-gray-8 rounded-12 bg-white px-16 py-12">
                    {restaurant
                        ? currentFound.place?.name ||
                          restaurant.label ||
                          (currentFound.status === 'loading'
                              ? '식당을 불러오는 중…'
                              : '고른 식당')
                        : '고른 식당이 없어요'}
                </p>
                {restaurant && (
                    <div className="flex flex-col gap-6">
                        <label
                            htmlFor="edit-restaurant-label"
                            className="text-body2-semibold text-black">
                            친구들에게 보일 식당 이름 (선택)
                        </label>
                        <input
                            id="edit-restaurant-label"
                            autoComplete="off"
                            enterKeyHint="done"
                            value={restaurant.label ?? ''}
                            maxLength={40}
                            onChange={e =>
                                setRestaurant({
                                    ...restaurant,
                                    label: e.target.value || undefined
                                })
                            }
                            placeholder="예: 회사 앞 국밥집"
                            className="rounded-8 border-gray-2 text-body1-medium min-h-44 border bg-white px-12"
                        />
                    </div>
                )}
                {searching && (
                    <RestaurantSearch
                        near={currentFound.place ?? null}
                        onPick={place => {
                            setRestaurant({
                                ...place,
                                label: restaurant?.label
                            })
                            setSearching(false)
                        }}
                    />
                )}
            </section>

            {/* 태그 */}
            <section
                aria-labelledby="edit-tags"
                className="flex flex-col gap-8">
                <h2
                    id="edit-tags"
                    className="text-body1-bold text-black">
                    함께 먹은 친구
                </h2>
                <div className="flex w-full flex-wrap gap-10">
                    {tagIds.map(id => (
                        <button
                            key={id}
                            type="button"
                            aria-label={`@${nameOf(id)} 태그 빼기`}
                            onClick={() => toggleTag(id)}
                            className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 rounded-full px-12 py-6">
                            @{nameOf(id)} ×
                        </button>
                    ))}
                    {!isPrivate && (
                        <button
                            type="button"
                            aria-label="친구 태그하기"
                            aria-expanded={pickerOpen}
                            onClick={() => setPickerOpen(v => !v)}
                            className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 rounded-full px-12 py-6">
                            태그+
                        </button>
                    )}
                </div>
                {isPrivate && (
                    <p className="text-body2-medium text-gray-6">
                        나만 보기 글에는 친구를 새로 태그할 수 없어요.
                    </p>
                )}
                {pickerOpen &&
                    !isPrivate &&
                    (friendsLoading ? (
                        <p
                            role="status"
                            className="text-body2-medium text-gray-5">
                            친구 목록을 불러오는 중…
                        </p>
                    ) : friends.length === 0 ? (
                        <p className="text-body2-medium text-gray-6">
                            태그할 친구가 없어요.
                        </p>
                    ) : (
                        <ul
                            aria-label="태그할 친구"
                            className="rounded-12 flex max-h-200 flex-col overflow-y-auto bg-white">
                            {friends.map(f => {
                                const refused = refusedIds.has(f.memberId)
                                const on = tagIds.includes(f.memberId)
                                return (
                                    <li key={f.memberId}>
                                        <button
                                            type="button"
                                            disabled={refused}
                                            aria-pressed={on}
                                            onClick={() =>
                                                toggleTag(f.memberId)
                                            }
                                            className={`text-body1-semibold flex w-full justify-between px-16 py-10 text-left disabled:opacity-60 ${
                                                on
                                                    ? 'bg-primary-100 text-primary-700'
                                                    : 'text-gray-7'
                                            }`}>
                                            <span>{f.userName}</span>
                                            {refused && (
                                                <span className="text-caption-medium text-gray-6">
                                                    태그를 거절했어요
                                                </span>
                                            )}
                                        </button>
                                    </li>
                                )
                            })}
                        </ul>
                    ))}
                {tagIds.some(id => !activeTagIds.includes(id)) && (
                    <p className="text-body2-medium text-gray-6">
                        새로 태그한 친구가 수락하면 그 친구 식사 기록에도
                        들어가요.
                    </p>
                )}
            </section>

            {message && (
                <p
                    role="alert"
                    className="text-body2-medium text-gray-7">
                    {message}
                </p>
            )}
            <div className="flex flex-col gap-8">
                <button
                    type="button"
                    disabled={!changed || isPending}
                    aria-disabled={!changed || isPending}
                    onClick={submit}
                    className={`w-full py-14 ${buttonClass({ off: !changed && !isPending })}`}>
                    <span className="text-title2-semibold">
                        {isPending ? '저장하는 중…' : '고친 내용 저장'}
                    </span>
                </button>
                <Link
                    to={`/post/${article.articleId}`}
                    replace
                    className="text-body2-semibold text-gray-6 flex min-h-44 items-center justify-center">
                    고치지 않고 돌아가기
                </Link>
            </div>
        </div>
    )
}

// 식당 이름으로 찾기. 지금 식당 근처부터 보여 준다(글을 올릴 때처럼 사진 위치는 다시 읽지 않는다).
function RestaurantSearch({
    near,
    onPick
}: {
    near: ResolvedPlace | null
    onPick: (r: RestaurantInfo) => void
}) {
    const { isLoaded, error: mapError, kakao, createPlaces } = useKakaoMap()
    const [results, setResults] = useState<Place[]>([])
    const [notice, setNotice] = useState('')
    const guard = useRef(createLatestGuard())
    // 지금 보이는 결과를 찾은 검색어. 글에 남겨 다시 찾는다
    const shownQuery = useRef('')
    useEffect(() => () => guard.current.cancel(), [])
    const search = (keyword: string) => {
        if (!keyword.trim()) {
            guard.current.cancel()
            setResults([])
            setNotice('')
            return
        }
        if (!isLoaded) return
        const isLatest = guard.current.next()
        const places = createPlaces() as unknown as {
            keywordSearch: (
                k: string,
                cb: (data: Place[], status: string) => void,
                o: object
            ) => void
        } | null
        const hasNear = Boolean(near?.lat && near?.lng)
        places?.keywordSearch(
            keyword,
            (data, status) => {
                if (!isLatest()) return
                shownQuery.current = keyword.trim()
                if (status === kakao.maps.services.Status.OK) {
                    setResults(data)
                    setNotice('')
                } else if (status === kakao.maps.services.Status.ZERO_RESULT) {
                    setResults([])
                    setNotice(
                        '검색 결과가 없어요. 다른 이름으로 검색해 보세요.'
                    )
                } else {
                    setResults([])
                    setNotice(
                        '음식점을 검색하지 못했어요. 잠시 후 다시 검색해 주세요.'
                    )
                }
            },
            {
                category_group_code: 'FD6',
                x: hasNear ? near!.lng : null,
                y: hasNear ? near!.lat : null,
                sort: hasNear ? kakao.maps.services.SortBy.DISTANCE : null
            }
        )
    }
    return (
        <div className="flex flex-col gap-10">
            <SearchInput
                handleSearch={search}
                placeholder="음식점 이름을 검색해 주세요."
            />
            {mapError && (
                <p
                    role="alert"
                    className="text-body2-medium text-gray-6 text-center">
                    {kakaoMapErrorMessage(mapError)}
                </p>
            )}
            {notice && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6 text-center">
                    {notice}
                </p>
            )}
            {results.map(place => (
                <RestaurantCard
                    key={place.id}
                    restaurant={{ ...place, selectUsers: [] }}
                    onClick={() =>
                        onPick(toRestaurantInfo(place, shownQuery.current))
                    }
                />
            ))}
        </div>
    )
}
