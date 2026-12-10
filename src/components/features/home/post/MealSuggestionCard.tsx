import { useEffect, useId, useRef, useState } from 'react'
import { apiErrorOf } from '@/lib/serverCopy'
import { HIDDEN_ARTICLE_CODE } from '@/lib/hiddenArticle'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
    getMealSuggestion,
    putMealSuggestion,
    type MealSuggestion
} from '@/apis/mealSuggestion'
import { loadMenuCategories, type MenuCategory } from '@/lib/menuCategories'
import { withEuro } from '@/lib/koreanParticle'
import { ThumbImg } from '@/components/features/onboarding/ThumbImg'
import { MenuSearchPanel } from './MenuSearchPanel'
import { MealExtrasSection } from './MealExtrasSection'

// 글을 막 올리면 인식 대기 행이 생기기 전일 수 있다(204). 한 번만 다시 묻는다.
export const MEAL_SUGGESTION_RETRY_MS = 3000
// 인식 중(PENDING·PROCESSING)이면 이 간격으로 다시 묻는다. 오래 걸리면 그만 묻고 직접 고르게 한다.
export const MEAL_SUGGESTION_POLL_MS = 2000
export const MEAL_SUGGESTION_POLL_MAX = 15
// 고른 뒤 결과 문구를 보여 주는 시간
export const MEAL_SUGGESTION_DONE_MS = 2000
export const MEAL_SUGGESTION_ERROR_COPY =
    '메뉴를 기록하지 못했어요. 잠시 후 다시 시도해 주세요.'
// 400: 서버가 받지 않는 메뉴. 새 상태를 다시 받는다.
// 400(직접 적은 이름): 서버가 받지 않는 이름(이모지, 기호만 등)
export const CUSTOM_MENU_NAME_COPY =
    '메뉴 이름은 20자 안에서 글자와 숫자로 적어 주세요.'
export const MEAL_SUGGESTION_STALE_COPY =
    '고를 수 없는 메뉴예요. 다른 메뉴를 골라 주세요.'
// 409: 다른 기기에서 먼저 바꿨다. 새 상태를 다시 받는다.
export const MEAL_SUGGESTION_CONFLICT_COPY =
    '다른 곳에서 먼저 바꿨어요. 다시 확인해 주세요.'
// 404 ARTICLE_HIDDEN: 보는 사이 운영자가 숨긴 글. 서버가 메뉴 바꾸기를 막는다(TimeToEat #635).
export const MEAL_SUGGESTION_HIDDEN_COPY =
    '운영정책에 따라 숨겨진 글이라 메뉴를 바꿀 수 없어요.'

const MAX_CANDIDATES = 3

/** 대표 메뉴 이름과 같이 먹은 메뉴 수. 예) '짜장면 외 2개' */
export function mealLabelWithExtras(data: {
    current: MealSuggestion['current']
    extras?: MealSuggestion['extras']
}): string {
    const label = data.current?.label ?? ''
    const more = data.extras?.length ?? 0
    return more > 0 ? `${label} 외 ${more}개` : label
}

type Pick = { code: string | null; label: string | null; customName?: string }

const isAnalyzing = (data: MealSuggestion | null | undefined) =>
    data?.status === 'PENDING' &&
    (data.analysis === 'PENDING' || data.analysis === 'PROCESSING')

/**
 * 내 글 상세에서 사진 인식 메뉴를 확인하고 고친다.
 * - 인식 중: "메뉴를 찾고 있어요"와 직접 고르기
 * - 고르기 전: 후보 3개, 메뉴 이름으로 찾기, "다 아니에요"
 * - 고른 뒤·인식 기록 없는 글: 한 줄 요약과 "바꾸기"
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

    // 204면 3초 뒤 한 번만 다시 묻는다
    const [retried, setRetried] = useState(false)
    useEffect(() => {
        if (!isSuccess || data !== null || retried) return
        const timer = setTimeout(() => {
            setRetried(true)
            refetch()
        }, MEAL_SUGGESTION_RETRY_MS)
        return () => clearTimeout(timer)
    }, [isSuccess, data, retried, refetch])

    // 인식 중이면 몇 번 더 묻는다
    const [polls, setPolls] = useState(0)
    const analyzing = isAnalyzing(data)
    const waitedTooLong = analyzing && polls >= MEAL_SUGGESTION_POLL_MAX
    useEffect(() => {
        if (!analyzing || polls >= MEAL_SUGGESTION_POLL_MAX) return
        const timer = setTimeout(() => {
            setPolls(n => n + 1)
            refetch()
        }, MEAL_SUGGESTION_POLL_MS)
        return () => clearTimeout(timer)
    }, [analyzing, polls, data, refetch])

    const candidates = (data?.candidates ?? []).slice(0, MAX_CANDIDATES)
    const [categories, setCategories] = useState<MenuCategory[]>([])
    useEffect(() => {
        if (candidates.length === 0) return
        let alive = true
        loadMenuCategories()
            .then(list => alive && setCategories(list))
            // 사진을 못 받아도 이름만으로 고를 수 있다
            .catch(() => {})
        return () => {
            alive = false
        }
    }, [candidates.length])

    // 고른 뒤·기록 없는 글에서 "바꾸기"를 누르면 펼친다
    const [editing, setEditing] = useState(false)
    const [searching, setSearching] = useState(false)

    const [doneText, setDoneText] = useState<string | null>(null)
    // 누른 버튼이 사라져 초점을 잃지 않도록 결과 문구로, 문구가 사라지면 한 줄 요약의 버튼으로 옮긴다
    const doneRef = useRef<HTMLParagraphElement>(null)
    const summaryButtonRef = useRef<HTMLButtonElement>(null)
    const [focusSummary, setFocusSummary] = useState(false)
    useEffect(() => {
        if (!doneText) return
        doneRef.current?.focus()
        const timer = setTimeout(() => {
            setDoneText(null)
            setFocusSummary(true)
        }, MEAL_SUGGESTION_DONE_MS)
        return () => clearTimeout(timer)
    }, [doneText])
    useEffect(() => {
        if (!focusSummary || !summaryButtonRef.current) return
        summaryButtonRef.current.focus()
        setFocusSummary(false)
    }, [focusSummary])

    const choose = useMutation({
        mutationFn: (pick: Pick) =>
            putMealSuggestion(
                articleId,
                pick.code,
                data?.revision,
                pick.customName
            ),
        // 인식 중 받아 오던 응답이 저장 뒤에 도착해 고른 결과를 덮지 않게 먼저 멈춘다
        onMutate: () => cache.cancelQueries({ queryKey }),
        onSuccess: (next, pick) => {
            // 직접 적기를 모르는 예전 서버는 customName 을 버리고 '다 아니에요'로 저장한다. 고른 것처럼 보이지 않게 알린다
            if (pick.customName && next?.status === 'DISMISSED') {
                cache.setQueryData<MealSuggestion | null>(queryKey, next)
                onError(MEAL_SUGGESTION_ERROR_COPY)
                return
            }
            const label = next?.current?.label ?? pick.label
            setDoneText(
                (pick.code === null && !pick.customName) || !label
                    ? '기록하지 않을게요'
                    : `${withEuro(label)} 기록했어요`
            )
            setEditing(false)
            setSearching(false)
            if (next) cache.setQueryData<MealSuggestion | null>(queryKey, next)
            else cache.invalidateQueries({ queryKey })
            cache.invalidateQueries({ queryKey: ['friends', 'meals'] })
        },
        onError: (error, variables) => {
            const { status, code } = apiErrorOf(error)
            if (code === HIDDEN_ARTICLE_CODE) {
                onError(MEAL_SUGGESTION_HIDDEN_COPY)
                // 글을 다시 받으면 글 화면이 숨김 안내와 이의 제기 길로 바뀐다(C-UX2c)
                cache.invalidateQueries({ queryKey: ['article', articleId] })
                return
            }
            if (status === 400 || status === 409) {
                cache.invalidateQueries({ queryKey })
                onError(
                    status === 409
                        ? MEAL_SUGGESTION_CONFLICT_COPY
                        : variables.customName
                          ? CUSTOM_MENU_NAME_COPY
                          : MEAL_SUGGESTION_STALE_COPY
                )
                return
            }
            onError(MEAL_SUGGESTION_ERROR_COPY)
        }
    })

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

    // 첫 응답 전, 204를 한 번 더 묻기 전에는 아무것도 그리지 않는다.
    // 다시 받다 실패해도(isSuccess=false) 이미 받은 data로 계속 그린다
    if (data === undefined || (data === null && !retried)) return null

    const settled = data === null || data.status !== 'PENDING'
    if (settled && !editing) {
        const confirmed = data?.status === 'CONFIRMED' && data.current
        // 같이 먹은 메뉴는 대표가 정해진 글에서만, 그 필드를 주는 새 서버일 때만 보인다
        const showExtras =
            confirmed &&
            (data.extras !== undefined || data.extraCandidates !== undefined)
        const summary =
            data === null
                ? '이 글의 메뉴를 아직 기록하지 않았어요'
                : confirmed
                  ? `기록한 메뉴: ${mealLabelWithExtras(data)}`
                  : '메뉴를 기록하지 않았어요'
        return (
            <section
                aria-labelledby={titleId}
                className="shadow-drop-1 rounded-12 flex flex-col bg-white px-16 py-8">
                <div className="flex items-center justify-between gap-12">
                    <h2
                        id={titleId}
                        className="text-body2-medium text-gray-7 min-w-0 break-keep">
                        {summary}
                    </h2>
                    <button
                        ref={summaryButtonRef}
                        type="button"
                        onClick={() => {
                            setEditing(true)
                            // 후보가 없으면 바로 찾기 칸을 연다
                            setSearching(candidates.length === 0)
                        }}
                        className="text-body2-semibold text-primary-800 min-h-44 shrink-0 px-8">
                        {data?.status === 'CONFIRMED'
                            ? '바꾸기'
                            : '메뉴 고르기'}
                    </button>
                </div>
                {showExtras && (
                    <MealExtrasSection
                        articleId={articleId}
                        data={data}
                        copy={{
                            conflict: MEAL_SUGGESTION_CONFLICT_COPY,
                            hidden: MEAL_SUGGESTION_HIDDEN_COPY
                        }}
                        onError={onError}
                    />
                )}
            </section>
        )
    }

    const pressedCode = choose.isPending
        ? choose.variables?.code
        : data?.current?.code
    const noCandidates = candidates.length === 0
    const showSearch =
        searching || (noCandidates && !analyzing) || waitedTooLong

    let title: string
    let help: string
    if (analyzing && !waitedTooLong) {
        title = '사진에서 메뉴를 찾고 있어요'
        help = '조금만 기다리거나 직접 골라 주세요.'
    } else if (analyzing) {
        title = '메뉴 찾기가 오래 걸려요'
        help = '메뉴 이름으로 찾아 골라 주세요.'
    } else if (noCandidates) {
        title =
            data?.analysis === 'FAILED'
                ? '사진을 확인하지 못했어요'
                : data?.current
                  ? `${withEuro(data.current.label)} 기록했어요`
                  : '어떤 메뉴인가요?'
        help = '메뉴 이름으로 찾아 골라 주세요.'
    } else {
        title = data?.current
            ? `${withEuro(data.current.label)} 기록했어요. 맞나요?`
            : '어떤 메뉴인가요?'
        help = '사진으로 찾은 메뉴예요. 맞는 메뉴를 골라 주세요.'
    }
    // 메뉴가 정해지지 않은 글은 챌린지·초대 보상에 들어가지 않는다(E-04). 찾는 중에는 덧붙이지 않는다
    if (!data?.current && !(analyzing && !waitedTooLong))
        help += ' 메뉴를 골라야 챌린지에 들어가요.'

    return (
        <section
            aria-labelledby={titleId}
            aria-busy={analyzing && !waitedTooLong}
            className="shadow-drop-1 rounded-12 flex flex-col gap-12 bg-white p-16">
            <div className="flex flex-col gap-4">
                <h2
                    id={titleId}
                    className="text-body1-semibold text-gray-8">
                    {title}
                </h2>
                <p
                    className="text-caption-medium text-gray-5"
                    role={analyzing ? 'status' : undefined}>
                    {help}
                </p>
            </div>
            {candidates.length > 0 && (
                <div className="grid grid-cols-3 gap-8">
                    {candidates.map(candidate => {
                        const pressed = pressedCode === candidate.code
                        const item = categories.find(
                            c => c.id === candidate.code
                        )
                        return (
                            <button
                                key={candidate.code}
                                type="button"
                                aria-pressed={pressed}
                                disabled={choose.isPending}
                                onClick={() =>
                                    choose.mutate({
                                        code: candidate.code,
                                        label: candidate.label
                                    })
                                }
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
                                            // 카드 p-16·버튼 p-6 안 3열: 390px 화면 89px, 480px 에서 119px
                                            sizes="(min-width: 480px) 119px, calc((100vw - 88px) / 3 - 12px)"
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
                                        pressed
                                            ? 'text-primary-800'
                                            : 'text-gray-8'
                                    }`}>
                                    {candidate.label}
                                </span>
                            </button>
                        )
                    })}
                </div>
            )}
            {/* 자동 저장된 대표가 있으면 "맞나요?" 아래에서도 같이 먹은 메뉴를 고를 수 있다 */}
            {data?.current &&
                !editing &&
                (data.extras !== undefined ||
                    data.extraCandidates !== undefined) && (
                    <MealExtrasSection
                        articleId={articleId}
                        data={data}
                        copy={{
                            conflict: MEAL_SUGGESTION_CONFLICT_COPY,
                            hidden: MEAL_SUGGESTION_HIDDEN_COPY
                        }}
                        onError={onError}
                    />
                )}
            {showSearch ? (
                <MenuSearchPanel
                    disabled={choose.isPending}
                    autoFocus={searching}
                    onPick={menu =>
                        choose.mutate(
                            'customName' in menu
                                ? {
                                      code: null,
                                      label: menu.customName,
                                      customName: menu.customName
                                  }
                                : menu
                        )
                    }
                />
            ) : (
                <button
                    type="button"
                    disabled={choose.isPending}
                    onClick={() => setSearching(true)}
                    className="rounded-12 border-gray-2 text-body2-semibold text-gray-7 min-h-44 w-full border bg-white disabled:opacity-60">
                    {analyzing ? '직접 고르기' : '찾는 메뉴가 없어요'}
                </button>
            )}
            {(!analyzing || waitedTooLong) && (
                <button
                    type="button"
                    aria-pressed={
                        choose.isPending &&
                        choose.variables?.code === null &&
                        !choose.variables?.customName
                    }
                    disabled={choose.isPending}
                    onClick={() => choose.mutate({ code: null, label: null })}
                    className="rounded-12 text-body2-semibold text-gray-6 bg-gray-1 min-h-44 w-full disabled:opacity-60">
                    {noCandidates ? '기록하지 않을게요' : '다 아니에요'}
                </button>
            )}
            {editing && (
                <button
                    type="button"
                    onClick={() => {
                        setEditing(false)
                        setSearching(false)
                    }}
                    className="text-caption-medium text-gray-5 min-h-44 self-center px-8">
                    닫기
                </button>
            )}
        </section>
    )
}
