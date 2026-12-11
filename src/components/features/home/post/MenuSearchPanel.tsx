import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { loadMenuCategories, type MenuCategory } from '@/lib/menuCategories'
import { CUSTOM_MENU_MAX, hasExactMenu, searchMenus } from '@/lib/menuSearch'
import { withExtras } from '@/lib/menuExtras'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'

export const MENU_SEARCH_LIMIT = 20
export const MENU_SEARCH_LOAD_ERROR_COPY = '메뉴 목록을 불러오지 못했어요.'
export const MENU_SEARCH_EMPTY_COPY =
    '찾는 메뉴가 없어요. 적은 이름 그대로 기록할 수 있어요.'
export const MENU_SEARCH_NO_RESULT_COPY =
    '찾는 메뉴가 없어요. 다른 이름으로 찾아 주세요.'
export const CUSTOM_MENU_TOO_LONG_COPY = `메뉴 이름은 ${CUSTOM_MENU_MAX}자까지 적을 수 있어요.`

/**
 * 메뉴 목록(categories.json)에서 이름이나 초성으로 찾아 하나를 고른다.
 * 앱이 이미 받아 둔 목록이라 입력할 때마다 바로 거른다(Enter 필요 없음).
 */
export function MenuSearchPanel({
    onPick,
    disabled,
    autoFocus,
    allowCustom = true,
    label = '메뉴 이름으로 찾기'
}: {
    // customName: 목록에 없어 적은 이름 그대로 기록한다
    onPick: (
        menu: { code: string; label: string } | { customName: string }
    ) => void
    disabled?: boolean
    autoFocus?: boolean
    // false 면 목록에 없는 이름을 그대로 기록하는 버튼을 숨긴다(같이 먹은 메뉴는 코드만 받는다)
    allowCustom?: boolean
    label?: string
}) {
    const inputId = useId()
    const resultId = useId()
    const statusId = useId()
    const inputRef = useRef<HTMLInputElement>(null)
    const [menus, setMenus] = useState<MenuCategory[] | null>(null)
    const [loadFailed, setLoadFailed] = useState(false)
    const [attempt, setAttempt] = useState(0)
    const [query, setQuery] = useState('')

    useEffect(() => {
        let alive = true
        setLoadFailed(false)
        loadMenuCategories()
            .then(list => alive && setMenus(list))
            .catch(() => alive && setLoadFailed(true))
        return () => {
            alive = false
        }
    }, [attempt])

    useEffect(() => {
        if (autoFocus) inputRef.current?.focus()
    }, [autoFocus])

    const items = useMemo(() => (menus ? withExtras(menus) : null), [menus])
    const results = useMemo(
        () => (items ? searchMenus(items, query, MENU_SEARCH_LIMIT) : []),
        [items, query]
    )
    const searched = query.trim().length > 0
    const customName = query.trim().replace(/\s+/g, ' ')
    const canAddCustom =
        allowCustom &&
        Boolean(items) &&
        searched &&
        !hasExactMenu(results, customName)
    const customTooLong = [...customName].length > CUSTOM_MENU_MAX
    // 화면 읽기 프로그램에는 결과 목록 대신 개수만 알린다(입력할 때마다 20개를 읽지 않게)
    const statusText = !menus
        ? '메뉴 목록을 불러오는 중이에요.'
        : !searched
          ? ''
          : results.length === 0
            ? allowCustom
                ? MENU_SEARCH_EMPTY_COPY
                : MENU_SEARCH_NO_RESULT_COPY
            : `메뉴 ${results.length}개를 찾았어요.`

    return (
        <div className="flex flex-col gap-8">
            <label
                htmlFor={inputId}
                className="text-caption-medium text-gray-6">
                {label}
            </label>
            <input
                id={inputId}
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                autoComplete="off"
                placeholder="예: 된장찌개, ㄷㅈㅉㄱ"
                value={query}
                aria-controls={resultId}
                aria-describedby={statusId}
                onChange={e => setQuery(e.target.value)}
                className="rounded-12 border-gray-2 text-body1-medium text-gray-8 placeholder:text-gray-4 focus:border-primary-main min-h-44 w-full border bg-white px-12 outline-none disabled:opacity-60"
            />
            {/* 불러오는 중·결과 없음은 보이는 문구로, 결과 개수는 화면 읽기 프로그램에만 알린다 */}
            <p
                id={statusId}
                role="status"
                className={
                    loadFailed || !searched || !menus || results.length > 0
                        ? 'sr-only'
                        : 'text-caption-medium text-gray-5 py-8'
                }>
                {loadFailed ? '' : statusText}
            </p>
            {loadFailed ? (
                <div className="flex items-center justify-between gap-8">
                    <p
                        role="alert"
                        className="text-caption-medium text-gray-6">
                        {MENU_SEARCH_LOAD_ERROR_COPY}
                    </p>
                    <button
                        type="button"
                        onClick={() => setAttempt(n => n + 1)}
                        className="text-caption-medium text-primary-800 min-h-44 shrink-0 px-8">
                        다시 불러오기
                    </button>
                </div>
            ) : (
                <div id={resultId}>
                    {results.length > 0 && (
                        <ul
                            aria-label="찾은 메뉴"
                            className="flex max-h-264 flex-col overflow-y-auto">
                            {results.map(menu => (
                                <li key={menu.id}>
                                    <button
                                        type="button"
                                        disabled={disabled}
                                        onClick={() =>
                                            onPick({
                                                code: menu.id,
                                                label: menu.name
                                            })
                                        }
                                        className="hover:bg-primary-100 focus-visible:bg-primary-100 rounded-12 flex min-h-44 w-full items-center gap-12 px-4 py-4 text-left outline-none disabled:opacity-60">
                                        <span className="h-36 w-36 shrink-0">
                                            {menu.images && menu.placeholder ? (
                                                <ThumbImg
                                                    item={menu as MenuCategory}
                                                    size="full"
                                                    aspectRatio="1/1"
                                                    sizes="36px"
                                                />
                                            ) : (
                                                // 사진이 아직 없는 새 메뉴
                                                <span
                                                    aria-hidden
                                                    className="rounded-12 bg-gray-1 block h-full w-full"
                                                />
                                            )}
                                        </span>
                                        <span className="text-body2-medium text-gray-8 min-w-0 break-keep">
                                            {menu.name}
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    {canAddCustom && (
                        <div className="flex flex-col gap-4 pt-8">
                            <button
                                type="button"
                                disabled={disabled || customTooLong}
                                onClick={() => onPick({ customName })}
                                className="rounded-12 border-primary-main text-body2-semibold text-primary-800 min-h-44 w-full border bg-white px-12 break-keep disabled:opacity-60">
                                ‘{customName}’ 그대로 기록하기
                            </button>
                            {customTooLong && (
                                <p className="text-caption-medium text-gray-6">
                                    {CUSTOM_MENU_TOO_LONG_COPY}
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
