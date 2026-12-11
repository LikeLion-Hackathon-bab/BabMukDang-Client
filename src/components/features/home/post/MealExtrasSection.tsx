import { useEffect, useId, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
    MEAL_EXTRAS_MAX,
    putMealExtras,
    type MealSuggestion
} from '@/apis/mealSuggestion'
import { apiErrorOf } from '@/lib/serverCopy'
import { HIDDEN_ARTICLE_CODE } from '@/lib/hiddenArticle'
import { loadMenuCategories, type MenuCategory } from '@/lib/menuCategories'
import { withEul } from '@/lib/koreanParticle'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'
import { MenuSearchPanel } from './MenuSearchPanel'

export const MEAL_EXTRAS_ERROR_COPY =
    '같이 먹은 메뉴를 기록하지 못했어요. 잠시 후 다시 시도해 주세요.'
// 400: 서버가 받지 않는 메뉴(목록에 없거나 대표와 같음). 새 상태를 다시 받는다
export const MEAL_EXTRAS_STALE_COPY =
    '기록할 수 없는 메뉴예요. 다른 메뉴를 골라 주세요.'
export const MEAL_EXTRAS_SAME_AS_MAIN_COPY = '대표 메뉴로 이미 기록한 메뉴예요.'
export const MEAL_EXTRAS_SAVING_COPY = '저장하는 중이에요…'
export const MEAL_EXTRAS_HELP_COPY = `같이 먹은 메뉴를 눌러 기록해 주세요. ${MEAL_EXTRAS_MAX}개까지 고를 수 있어요.`
export const MEAL_EXTRAS_FULL_COPY = `${MEAL_EXTRAS_MAX}개를 다 골랐어요. 더하려면 하나를 빼 주세요.`

// 이 파일 안 문구는 MealSuggestionCard 의 choose 흐름과 같은 규칙을 따른다.
// 대표 카드에서 쓰는 409·숨김 문구는 그쪽 상수를 넘겨받는다(서로 import 하면 순환이 생긴다)
export type MealExtrasCopy = { conflict: string; hidden: string }

type Chip = { code: string; label: string }
type Save = { codes: string[]; added?: Chip; message: string }

/**
 * 대표 메뉴를 기록한 글에서 같이 먹은 메뉴를 더하고 뺀다.
 * 사진에서 더 찾은 후보는 기본으로 고르지 않는다(눌러야 기록). 누를 때마다 목록 전체를 PUT 한다.
 * 저장 중에는 누른 결과를 칩에 먼저 보이고(대표 고르기와 같음) 칩을 모두 잠근다.
 */
export function MealExtrasSection({
    articleId,
    data,
    copy,
    onError
}: {
    articleId: number
    data: MealSuggestion
    copy: MealExtrasCopy
    onError: (message: string) => void
}) {
    const headingId = useId()
    const helpId = useId()
    const cache = useQueryClient()
    const queryKey = ['mealSuggestion', articleId]
    const saved = data.extras ?? []
    const mainCode = data.current?.code

    const [categories, setCategories] = useState<MenuCategory[]>([])
    useEffect(() => {
        let alive = true
        loadMenuCategories()
            .then(list => alive && setCategories(list))
            // 사진을 못 받아도 이름만으로 고를 수 있다
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [])

    const [adding, setAdding] = useState(false)
    const [statusText, setStatusText] = useState('')
    const addButtonRef = useRef<HTMLButtonElement>(null)

    const save = useMutation({
        mutationFn: (next: Save) =>
            putMealExtras(articleId, next.codes, data.revision),
        // 받아 오던 응답이 저장 뒤에 도착해 결과를 덮지 않게 먼저 멈춘다
        onMutate: () => cache.cancelQueries({ queryKey }),
        onSuccess: (next, variables) => {
            setStatusText(variables.message)
            if (next) cache.setQueryData<MealSuggestion | null>(queryKey, next)
            else cache.invalidateQueries({ queryKey })
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        },
        onError: error => {
            setStatusText('')
            const { status, code } = apiErrorOf(error)
            if (code === HIDDEN_ARTICLE_CODE) {
                onError(copy.hidden)
                cache.invalidateQueries({ queryKey: ['article', articleId] })
                return
            }
            if (status === 400 || status === 409) {
                cache.invalidateQueries({ queryKey })
                onError(status === 409 ? copy.conflict : MEAL_EXTRAS_STALE_COPY)
                return
            }
            onError(MEAL_EXTRAS_ERROR_COPY)
        }
    })

    // 저장 중에는 보낸 목록을 먼저 보인다. 실패하면 저장된 목록으로 돌아간다
    const codes = save.isPending ? save.variables.codes : saved.map(e => e.code)
    // 칩 자리는 누르고 빼도 바뀌지 않게 한다: 사진 후보 순서 → 찾아서 더한 메뉴(저장 순서)
    const chips: Chip[] = []
    for (const c of data.extraCandidates ?? []) {
        if (!chips.some(x => x.code === c.code)) chips.push(c)
    }
    for (const e of saved) {
        if (!chips.some(x => x.code === e.code)) chips.push(e)
    }
    const added = save.isPending ? save.variables.added : undefined
    if (added && !chips.some(x => x.code === added.code)) chips.push(added)

    const full = codes.length >= MEAL_EXTRAS_MAX
    const toggle = (chip: Chip) => {
        const on = codes.includes(chip.code)
        save.mutate({
            codes: on
                ? codes.filter(c => c !== chip.code)
                : [...codes, chip.code],
            message: on
                ? `${withEul(chip.label)} 뺐어요`
                : `${withEul(chip.label)} 더했어요`
        })
    }

    // 찾기 칸을 닫으면 "메뉴 더하기"로 초점을 돌린다. 저장 중에는 버튼이 잠겨 있어 끝난 뒤 옮긴다
    const [focusAdd, setFocusAdd] = useState(false)
    const addLocked = save.isPending || full
    useEffect(() => {
        if (!focusAdd || adding || save.isPending) return
        addButtonRef.current?.focus()
        setFocusAdd(false)
    }, [focusAdd, adding, save.isPending])

    const status = save.isPending ? MEAL_EXTRAS_SAVING_COPY : statusText

    return (
        <div
            role="group"
            aria-labelledby={headingId}
            aria-describedby={helpId}
            className="border-gray-1 flex flex-col gap-8 border-t pt-12 pb-8">
            <h3
                id={headingId}
                className="text-body2-semibold text-gray-8">
                같이 먹은 메뉴도 있나요?
            </h3>
            <p
                id={helpId}
                className="text-caption-medium text-gray-6">
                {full ? MEAL_EXTRAS_FULL_COPY : MEAL_EXTRAS_HELP_COPY}
            </p>
            {chips.length > 0 && (
                <ul
                    aria-label="같이 먹은 메뉴"
                    className="flex flex-wrap gap-8">
                    {chips.map(chip => {
                        const pressed = codes.includes(chip.code)
                        const item = categories.find(c => c.id === chip.code)
                        return (
                            <li
                                key={chip.code}
                                className="max-w-full min-w-0">
                                <button
                                    type="button"
                                    aria-pressed={pressed}
                                    // 저장 중에는 disabled 대신 aria-disabled: 초점이 body 로 빠지지 않게
                                    disabled={
                                        !save.isPending && !pressed && full
                                    }
                                    aria-disabled={save.isPending || undefined}
                                    onClick={() => {
                                        if (!save.isPending) toggle(chip)
                                    }}
                                    className={`flex min-h-44 max-w-full items-center gap-6 rounded-full border py-4 pr-12 pl-4 transition-colors disabled:opacity-60 ${
                                        pressed
                                            ? 'border-primary-main bg-primary-100'
                                            : 'border-gray-2 bg-white'
                                    }`}>
                                    <span className="h-32 w-32 shrink-0 overflow-hidden rounded-full">
                                        {item ? (
                                            <ThumbImg
                                                item={item}
                                                size="full"
                                                aspectRatio="1/1"
                                            />
                                        ) : (
                                            <span
                                                aria-hidden
                                                className="bg-gray-1 block h-full w-full"
                                            />
                                        )}
                                    </span>
                                    <span
                                        className={`text-body2-medium min-w-0 truncate ${
                                            pressed
                                                ? 'text-primary-800'
                                                : 'text-gray-8'
                                        }`}>
                                        {chip.label}
                                    </span>
                                    {/* 색만으로 고른 것을 알리지 않게 표시를 더한다 */}
                                    <svg
                                        aria-hidden
                                        viewBox="0 0 16 16"
                                        className={`h-16 w-16 shrink-0 ${
                                            pressed
                                                ? 'text-primary-800'
                                                : 'text-gray-5'
                                        }`}>
                                        {pressed ? (
                                            <path
                                                d="M3.5 8.5l3 3 6-7"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                            />
                                        ) : (
                                            <path
                                                d="M8 3.5v9M3.5 8h9"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                            />
                                        )}
                                    </svg>
                                </button>
                            </li>
                        )
                    })}
                </ul>
            )}
            {adding ? (
                <>
                    <MenuSearchPanel
                        label="같이 먹은 메뉴 찾기"
                        allowCustom={false}
                        autoFocus
                        disabled={save.isPending}
                        onPick={menu => {
                            if (!('code' in menu)) return
                            if (menu.code === mainCode) {
                                onError(MEAL_EXTRAS_SAME_AS_MAIN_COPY)
                                return
                            }
                            setAdding(false)
                            setFocusAdd(true)
                            if (codes.includes(menu.code)) return
                            save.mutate({
                                codes: [...codes, menu.code],
                                added: menu,
                                message: `${withEul(menu.label)} 더했어요`
                            })
                        }}
                    />
                    <button
                        type="button"
                        onClick={() => {
                            setAdding(false)
                            setFocusAdd(true)
                        }}
                        className="text-caption-medium text-gray-6 min-h-44 self-center px-8">
                        찾기 닫기
                    </button>
                </>
            ) : (
                <button
                    ref={addButtonRef}
                    type="button"
                    disabled={addLocked}
                    onClick={() => setAdding(true)}
                    className="rounded-12 border-gray-2 text-body2-semibold text-gray-7 min-h-44 w-full border bg-white disabled:opacity-60">
                    메뉴 더하기
                </button>
            )}
            <p
                role="status"
                className="text-caption-medium text-gray-6 min-h-16">
                {status}
            </p>
        </div>
    )
}
