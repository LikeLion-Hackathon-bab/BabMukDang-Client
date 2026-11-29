import { useEffect, useId, useRef, useState } from 'react'
import { apiErrorOf } from '@/lib/serverCopy'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getMealSuggestion,
    putMealSuggestion,
    type MealSuggestion
} from '@/apis/mealSuggestion'
import { loadMenuCategories, type MenuCategory } from '@/lib/menuCategories'
import { withEuro } from '@/lib/koreanParticle'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'

// 글을 막 올리면 사진 인식이 몇 초 걸려 후보가 아직 없다(204). 한 번만 다시 묻는다.
export const MEAL_SUGGESTION_RETRY_MS = 3000
// 고른 뒤 결과 문구를 보여 주는 시간
export const MEAL_SUGGESTION_DONE_MS = 2000
export const MEAL_SUGGESTION_ERROR_COPY =
    '메뉴를 기록하지 못했어요. 잠시 후 다시 시도해 주세요.'
// 400: 다시 인식해서 후보가 바뀌었다. 새 후보를 다시 받는다.
export const MEAL_SUGGESTION_STALE_COPY = '후보가 바뀌었어요. 다시 골라 주세요.'

const MAX_CANDIDATES = 3

/**
 * 내 글 상세에서 사진 인식 메뉴 후보 3개 중 하나를 고르게 한다.
 * status가 PENDING일 때만 보이고, 고르면 결과 문구를 잠깐 보인 뒤 사라진다.
 * 저장에 실패하면 onError로 문구를 넘기고 카드는 그대로 둔다.
 */
export function MealSuggestionCard({
    articleId,
    onError
}: {
    articleId: number
    onError: (message: string) => void
}) {
    const titleId = useId()
    const cache = useQueryClient()
    const queryKey = ['mealSuggestion', articleId]
    const { data, isSuccess, refetch } = useQuery({
        queryKey,
        queryFn: () => getMealSuggestion(articleId),
        retry: false,
        refetchOnWindowFocus: false
    })

    const [retried, setRetried] = useState(false)
    useEffect(() => {
        if (!isSuccess || data !== null || retried) return
        const timer = setTimeout(() => {
            setRetried(true)
            refetch()
        }, MEAL_SUGGESTION_RETRY_MS)
        return () => clearTimeout(timer)
    }, [isSuccess, data, retried, refetch])

    const [categories, setCategories] = useState<MenuCategory[]>([])
    const showable = data?.status === 'PENDING' && data.candidates.length > 0
    useEffect(() => {
        if (!showable) return
        let alive = true
        loadMenuCategories()
            .then(list => alive && setCategories(list))
            // 사진을 못 받아도 이름만으로 고를 수 있다
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [showable])

    const [doneText, setDoneText] = useState<string | null>(null)
    const [hidden, setHidden] = useState(false)
    // 누른 버튼이 사라져 초점을 잃지 않도록 결과 문구로 옮긴다
    const doneRef = useRef<HTMLParagraphElement>(null)
    useEffect(() => {
        if (!doneText) return
        doneRef.current?.focus()
        const timer = setTimeout(() => setHidden(true), MEAL_SUGGESTION_DONE_MS)
        return () => clearTimeout(timer)
    }, [doneText])

    const choose = useMutation({
        mutationFn: (code: string | null) => putMealSuggestion(articleId, code),
        onSuccess: (next, code) => {
            const label = data?.candidates.find(c => c.code === code)?.label
            setDoneText(
                code === null || !label
                    ? '기록하지 않을게요'
                    : `${withEuro(label)} 기록했어요`
            )
            if (next) cache.setQueryData<MealSuggestion | null>(queryKey, next)
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        },
        onError: error => {
            if (apiErrorOf(error).status === 400) {
                cache.invalidateQueries({ queryKey })
                onError(MEAL_SUGGESTION_STALE_COPY)
                return
            }
            onError(MEAL_SUGGESTION_ERROR_COPY)
        }
    })

    if (hidden) return null
    if (doneText)
        return (
            <section
                aria-labelledby={titleId}
                className="shadow-drop-1 rounded-12 bg-white px-16 py-20">
                <p
                    id={titleId}
                    ref={doneRef}
                    tabIndex={-1}
                    role="status"
                    className="text-body1-semibold text-gray-8 text-center">
                    {doneText}
                </p>
            </section>
        )
    if (!data || !showable) return null

    const candidates = data.candidates.slice(0, MAX_CANDIDATES)
    const pressedCode = choose.isPending ? choose.variables : data.current?.code
    const title = data.current
        ? `${withEuro(data.current.label)} 기록했어요. 맞나요?`
        : '어떤 메뉴인가요?'

    return (
        <section
            aria-labelledby={titleId}
            className="shadow-drop-1 rounded-12 flex flex-col gap-12 bg-white p-16">
            <div className="flex flex-col gap-4">
                <h2
                    id={titleId}
                    className="text-body1-semibold text-gray-8">
                    {title}
                </h2>
                <p className="text-caption-medium text-gray-5">
                    사진으로 찾은 메뉴예요. 맞는 메뉴를 골라 주세요.
                </p>
            </div>
            <div className="grid grid-cols-3 gap-8">
                {candidates.map(candidate => {
                    const pressed = pressedCode === candidate.code
                    const item = categories.find(c => c.id === candidate.code)
                    return (
                        <button
                            key={candidate.code}
                            type="button"
                            aria-pressed={pressed}
                            disabled={choose.isPending}
                            onClick={() => choose.mutate(candidate.code)}
                            className={`rounded-12 flex min-w-0 flex-col items-center gap-6 border p-6 pb-8 transition-colors disabled:opacity-60 ${
                                pressed
                                    ? 'border-primary-main bg-primary-100'
                                    : 'border-gray-2 bg-white'
                            }`}>
                            <span className="aspect-square w-full">
                                {item ? (
                                    <ThumbImg
                                        item={item}
                                        size="full"
                                        aspectRatio="1/1"
                                    />
                                ) : (
                                    <span
                                        aria-hidden
                                        className="bg-gray-1 rounded-12 block h-full w-full"
                                    />
                                )}
                            </span>
                            <span
                                className={`text-caption-medium w-full text-center break-keep ${
                                    pressed ? 'text-primary-800' : 'text-gray-8'
                                }`}>
                                {candidate.label}
                            </span>
                        </button>
                    )
                })}
            </div>
            <button
                type="button"
                aria-pressed={choose.isPending && choose.variables === null}
                disabled={choose.isPending}
                onClick={() => choose.mutate(null)}
                className="rounded-12 text-body2-semibold text-gray-6 bg-gray-1 min-h-44 w-full disabled:opacity-60">
                다 아니에요
            </button>
        </section>
    )
}
