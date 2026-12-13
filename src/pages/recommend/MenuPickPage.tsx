import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'
import { isFoodCategory, loadMenuCategories } from '@/lib/menuCategories'
import { EXTRA_MENUS, MENU_ALIASES } from '@/lib/menuExtras'
import { mergeSameDish, searchMenus } from '@/lib/menuSearch'
import {
    placesPath,
    primaryAction,
    secondaryAction
} from '@/components/features/recommend/recommendLinks'
import { EmptyState } from '@/components/shared/EmptyState'

// 첫 줄만 바로 받고 나머지 사진은 화면에 들어올 때 받는다.
const EAGER_COUNT = 6
// 검색어가 없을 때 한 번에 그리는 메뉴 수. 500개 남짓을 한 번에 그리면 화면이 무거워 30개씩 더 본다.
const PAGE_SIZE = 30
const EXTRA_ALIASES = new Map(EXTRA_MENUS.map(m => [m.id, m.aliases]))

// 추천을 못 받았거나 직접 고르고 싶을 때: 메뉴 이름 검색 + 사진 격자 → 주변 식당 찾기.
export function MenuPickPage() {
    const navigate = useNavigate()
    const { setTitle, showCenterElement, resetHeader } = useHeader()
    useEffect(() => {
        showCenterElement()
        setTitle('메뉴 직접 고르기')
        return () => resetHeader()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const [query, setQuery] = useState('')
    const categories = useQuery({
        queryKey: ['menu-categories'],
        queryFn: () => loadMenuCategories(),
        staleTime: Infinity,
        retry: false
    })
    // 글쓰기 메뉴 찾기와 같은 검색(초성·다른 이름)을 쓰도록 다른 이름을 붙인다
    const foods = useMemo(
        () =>
            mergeSameDish(
                (categories.data ?? []).filter(isFoodCategory).map(c => ({
                    ...c,
                    aliases: MENU_ALIASES[c.id] ?? EXTRA_ALIASES.get(c.id) ?? []
                }))
            ),
        [categories.data]
    )
    const keyword = query.trim()
    const [limit, setLimit] = useState(PAGE_SIZE)
    // 검색 결과는 맞는 것을 모두 보인다(이름 시작 → 중간 → 다른 이름 순)
    const matched = useMemo(
        () => (keyword ? searchMenus(foods, keyword, foods.length) : foods),
        [foods, keyword]
    )
    const shown = keyword ? matched : matched.slice(0, limit)
    const hasMore = !keyword && matched.length > shown.length

    const goPlaces = (menu: string) => navigate(placesPath(menu))

    return (
        <div className="flex w-full min-w-0 flex-col gap-16 px-20 pt-16 pb-120">
            <form
                role="search"
                className="flex flex-col gap-8"
                onSubmit={e => {
                    e.preventDefault()
                    if (keyword) goPlaces(keyword)
                }}>
                <label
                    htmlFor="menu-search"
                    className="text-body2-semibold">
                    메뉴 이름
                </label>
                <input
                    id="menu-search"
                    type="search"
                    autoComplete="off"
                    value={query}
                    maxLength={30}
                    enterKeyHint="search"
                    onChange={e => setQuery(e.target.value)}
                    placeholder="예: 김치찌개"
                    className="rounded-12 border-gray-2 text-body1-medium min-h-48 w-full min-w-0 border bg-white px-16 outline-none"
                />
                {keyword && (
                    <button
                        type="submit"
                        className={primaryAction}>
                        <span className="min-w-0 break-words">
                            '{keyword}' 파는 주변 식당 찾기
                        </span>
                    </button>
                )}
            </form>

            {categories.isLoading && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    메뉴 목록을 불러오는 중…
                </p>
            )}
            {categories.isError && (
                <div className="rounded-12 bg-gray-1 flex flex-col gap-8 p-16">
                    <p
                        role="alert"
                        className="text-body2-medium text-gray-7">
                        메뉴 사진을 불러오지 못했어요. 메뉴 이름을 직접 써서
                        찾을 수도 있어요.
                    </p>
                    <button
                        type="button"
                        className={secondaryAction}
                        disabled={categories.isFetching}
                        onClick={() => categories.refetch()}>
                        {categories.isFetching ? '불러오는 중…' : '다시 시도'}
                    </button>
                </div>
            )}
            {categories.isSuccess && shown.length === 0 && (
                <EmptyState
                    size="inline"
                    className="items-start text-left break-words"
                    title={
                        keyword
                            ? `'${keyword}'와(과) 맞는 메뉴 사진이 없어요.`
                            : '고를 수 있는 메뉴가 없어요.'
                    }
                    description={
                        keyword
                            ? '위 버튼으로 이 이름 그대로 찾아볼 수 있어요.'
                            : undefined
                    }
                />
            )}
            {shown.length > 0 && (
                <ul
                    aria-label="메뉴 목록"
                    className="grid grid-cols-3 gap-8">
                    {shown.map((c, i) => (
                        <li
                            key={c.id}
                            className="min-w-0">
                            <button
                                type="button"
                                onClick={() => goPlaces(c.name)}
                                className="flex w-full min-w-0 flex-col items-center gap-4">
                                <ThumbImg
                                    item={{ ...c, priority: i < EAGER_COUNT }}
                                    size="full"
                                    aspectRatio="1/1"
                                    // 3열(gap 8, 좌우 여백 20): 390px 화면 111px, 앱 최대폭 480px 에서 141px
                                    sizes="(min-width: 480px) 141px, calc((100vw - 56px) / 3)"
                                    className="w-full"
                                />
                                <span className="text-caption-medium text-gray-7 w-full min-w-0 text-center break-words">
                                    {c.name}
                                </span>
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            {hasMore && (
                <button
                    type="button"
                    className={secondaryAction}
                    onClick={() => setLimit(n => n + PAGE_SIZE)}>
                    더 보기
                </button>
            )}
        </div>
    )
}
