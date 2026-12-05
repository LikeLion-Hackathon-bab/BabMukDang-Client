import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'
import { isFoodCategory, loadMenuCategories } from '@/lib/menuCategories'
import {
    placesPath,
    primaryAction,
    secondaryAction
} from '@/components/features/recommend/recommendLinks'

// 첫 줄만 바로 받고 나머지 사진은 화면에 들어올 때 받는다.
const EAGER_COUNT = 6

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
    const foods = useMemo(
        () => (categories.data ?? []).filter(isFoodCategory),
        [categories.data]
    )
    const keyword = query.trim()
    const shown = useMemo(() => {
        if (!keyword) return foods
        const k = keyword.toLowerCase().replace(/\s/g, '')
        return foods.filter(c =>
            c.name.toLowerCase().replace(/\s/g, '').includes(k)
        )
    }, [foods, keyword])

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
                <p
                    role="status"
                    className="text-body2-medium text-gray-6 break-words">
                    {keyword
                        ? `'${keyword}'와(과) 맞는 메뉴 사진이 없어요. 위 버튼으로 이 이름 그대로 찾아볼 수 있어요.`
                        : '고를 수 있는 메뉴가 없어요.'}
                </p>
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
        </div>
    )
}
