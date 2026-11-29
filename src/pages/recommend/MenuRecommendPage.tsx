import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import {
    getMenuRecommendation,
    getMyMenuRecommendation,
    recommendationFailureMessage,
    selectRecommendedMenu,
    sendRecommendationFeedback,
    undoNotInterested,
    type MenuRecommendationDetail,
    type MenuRecommendationItem,
    type RecentMode,
    type RecommendationRating
} from '@/apis/recommendation'
import { RecommendFallback } from '@/components/features/recommend/RecommendFallback'
import {
    placesPath,
    primaryAction,
    recommendationKey,
    secondaryAction
} from '@/components/features/recommend/recommendLinks'

const TOP_K = 5
const RECENT_MODE_KEY = 'reco.recentMode'
const RECENT_REASON = '최근에 먹은 메뉴예요'

const readRecentMode = (): RecentMode => {
    try {
        return localStorage.getItem(RECENT_MODE_KEY) === 'PENALIZE'
            ? 'PENALIZE'
            : 'EXCLUDE'
    } catch {
        return 'EXCLUDE'
    }
}
const saveRecentMode = (mode: RecentMode) => {
    try {
        localStorage.setItem(RECENT_MODE_KEY, mode)
    } catch {
        // 저장 못 해도 이번 화면에서는 고른 대로 쓴다.
    }
}

type Picked = { code: string | null; label: string }
// 추천 한 번(recommendationId)마다 화면에서 바꾼 것. id가 바뀌면 비운다.
type LocalState = {
    id: number | undefined
    hidden: string[]
    selected: Picked | null
    rating: RecommendationRating | null
}
const emptyLocal = (id: number | undefined): LocalState => ({
    id,
    hidden: [],
    selected: null,
    rating: null
})

const itemKey = (item: MenuRecommendationItem) => item.code ?? item.label

// SCR-24 AI 메뉴 추천: 선호·비선호·알레르기·최근 3일 식사를 반영한 개인 메뉴 후보.
export function MenuRecommendPage() {
    const navigate = useNavigate()
    const cache = useQueryClient()
    const { setTitle, showCenterElement, resetHeader } = useHeader()
    useEffect(() => {
        showCenterElement()
        setTitle('AI 메뉴 추천')
        return () => resetHeader()
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const [recentMode, setRecentMode] = useState<RecentMode>(readRecentMode)
    const reco = useQuery({
        queryKey: recommendationKey(recentMode),
        queryFn: () => getMyMenuRecommendation(TOP_K, { recentMode }),
        retry: false
    })
    const data = reco.data
    const recId = data?.recommendationId

    // 10분 안 같은 조건이면 서버가 앞 결과를 다시 준다. 그때는 이미 고른 것·숨긴 것을 받아 온다.
    const detail = useQuery({
        queryKey: ['menu-recommendation', 'detail', recId],
        queryFn: () => getMenuRecommendation(recId as number),
        enabled: recId != null && data?.cached === true,
        retry: false
    })

    const [localState, setLocalState] = useState<LocalState>(emptyLocal(recId))
    const local = localState.id === recId ? localState : emptyLocal(recId)
    const updateLocal = (fn: (prev: LocalState) => Partial<LocalState>) =>
        setLocalState(prev => {
            const base = prev.id === recId ? prev : emptyLocal(recId)
            return { ...base, ...fn(base) }
        })

    useEffect(() => {
        const d = detail.data
        if (!d || d.recommendationId !== recId) return
        setLocalState({
            id: recId,
            hidden: d.feedback?.notInterested ?? [],
            selected: d.selected
                ? { code: d.selected.code, label: d.selected.label }
                : null,
            rating: d.feedback?.rating ?? null
        })
    }, [detail.data, recId])

    const [lastHidden, setLastHidden] = useState<Picked | null>(null)
    const [actionError, setActionError] = useState('')
    const [thanks, setThanks] = useState(false)
    useEffect(() => {
        setLastHidden(null)
        setActionError('')
        setThanks(false)
    }, [recId])

    const touchHistory = () =>
        cache.invalidateQueries({
            queryKey: ['menu-recommendation', 'history']
        })
    const applySelected = (d: MenuRecommendationDetail | undefined) => {
        if (d?.selected)
            updateLocal(() => ({
                selected: { code: d.selected!.code, label: d.selected!.label }
            }))
    }

    // isPending 은 다음 렌더에야 바뀐다. 빠른 두 번 누름은 ref 로 막는다.
    const inFlight = useRef(new Set<string>())
    const once = (key: string, run: (done: () => void) => void) => {
        if (inFlight.current.has(key)) return
        inFlight.current.add(key)
        run(() => inFlight.current.delete(key))
    }

    const refresh = useMutation({
        mutationFn: (mode: RecentMode) =>
            getMyMenuRecommendation(TOP_K, { recentMode: mode, refresh: true }),
        onSuccess: (fresh, mode) => {
            cache.setQueryData(recommendationKey(mode), fresh)
        }
    })
    const refreshing = refresh.isPending || reco.isFetching
    const doRefresh = () => {
        if (refreshing) return
        once('refresh', done => {
            setActionError('')
            refresh.mutate(recentMode, { onSettled: done })
        })
    }

    const select = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            selectRecommendedMenu(id, code),
        onSuccess: d => {
            applySelected(d)
            touchHistory()
        }
    })
    const choose = (item: MenuRecommendationItem) => {
        const code = item.code
        const prev = local.selected
        const pick = () =>
            updateLocal(() => ({
                selected: { code: item.code, label: item.label }
            }))
        // 옛 서버(기록 없음)면 화면에서만 고른다.
        if (recId == null || !code) {
            pick()
            return
        }
        once('select', done => {
            setActionError('')
            pick()
            select.mutate(
                { id: recId, code },
                {
                    onSettled: done,
                    onError: () => {
                        updateLocal(() => ({ selected: prev }))
                        setActionError(
                            '메뉴를 고르지 못했어요. 잠시 후 다시 시도해 주세요.'
                        )
                    }
                }
            )
        })
    }

    const hideMutation = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            sendRecommendationFeedback(id, 'NOT_INTERESTED', code),
        onSuccess: touchHistory
    })
    const hide = (item: MenuRecommendationItem) => {
        const code = item.code
        if (recId == null || !code) return
        setActionError('')
        // 누르자마자 목록에서 뺀다. 실패하면 되돌린다.
        updateLocal(prev => ({
            hidden: prev.hidden.includes(code)
                ? prev.hidden
                : [...prev.hidden, code],
            selected: prev.selected?.code === code ? null : prev.selected
        }))
        setLastHidden({ code, label: item.label })
        hideMutation.mutate(
            { id: recId, code },
            {
                onError: () => {
                    updateLocal(prev => ({
                        hidden: prev.hidden.filter(c => c !== code)
                    }))
                    setLastHidden(null)
                    setActionError(
                        `'${item.label}'을(를) 숨기지 못했어요. 잠시 후 다시 시도해 주세요.`
                    )
                }
            }
        )
    }

    const undoMutation = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            undoNotInterested(id, code),
        onSuccess: touchHistory
    })
    const undo = () => {
        const target = lastHidden
        if (recId == null || !target?.code) return
        const code = target.code
        once('undo', done => {
            setActionError('')
            updateLocal(prev => ({
                hidden: prev.hidden.filter(c => c !== code)
            }))
            setLastHidden(null)
            undoMutation.mutate(
                { id: recId, code },
                {
                    onSettled: done,
                    onError: () => {
                        updateLocal(prev => ({
                            hidden: prev.hidden.includes(code)
                                ? prev.hidden
                                : [...prev.hidden, code]
                        }))
                        setLastHidden(target)
                        setActionError(
                            '되돌리지 못했어요. 잠시 후 다시 시도해 주세요.'
                        )
                    }
                }
            )
        })
    }

    const rate = useMutation({
        mutationFn: ({
            id,
            type
        }: {
            id: number
            type: RecommendationRating
        }) => sendRecommendationFeedback(id, type),
        onSuccess: touchHistory
    })
    const sendRating = (type: RecommendationRating) => {
        if (recId == null) return
        const prev = local.rating
        once('rate', done => {
            setActionError('')
            updateLocal(() => ({ rating: type }))
            rate.mutate(
                { id: recId, type },
                {
                    onSettled: done,
                    onSuccess: () => setThanks(true),
                    onError: () => {
                        updateLocal(() => ({ rating: prev }))
                        setActionError(
                            '의견을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
                        )
                    }
                }
            )
        })
    }

    const changeMode = (mode: RecentMode) => {
        if (mode === recentMode) return
        saveRecentMode(mode)
        setRecentMode(mode)
    }

    const allItems = data?.items ?? []
    const items = allItems.filter(
        item => !item.code || !local.hidden.includes(item.code)
    )
    const [first, ...rest] = items
    const canRecord = recId != null
    const selected = local.selected

    const renderActions = (item: MenuRecommendationItem) => {
        const isSelected =
            selected != null &&
            (selected.code ?? selected.label) === itemKey(item)
        return (
            <div className="flex flex-wrap gap-8">
                <button
                    type="button"
                    aria-pressed={isSelected}
                    aria-label={`${item.label} 이걸로 할래요`}
                    disabled={select.isPending}
                    onClick={() => choose(item)}
                    className={`rounded-12 text-body2-semibold min-h-44 flex-1 px-12 py-10 disabled:opacity-50 ${
                        isSelected
                            ? 'bg-primary-main text-white'
                            : 'border-primary-main text-primary-main border bg-white'
                    }`}>
                    {isSelected ? '골랐어요' : '이걸로 할래요'}
                </button>
                {canRecord && item.code && (
                    <button
                        type="button"
                        aria-label={`${item.label} 관심 없음`}
                        onClick={() => hide(item)}
                        className="rounded-12 border-gray-2 text-body2-semibold text-gray-5 min-h-44 border bg-white px-12 py-10">
                        관심 없음
                    </button>
                )}
            </div>
        )
    }
    const reasonsOf = (item: MenuRecommendationItem) =>
        item.recent
            ? item.reasons.filter(r => r !== RECENT_REASON)
            : item.reasons
    const recentBadge = (item: MenuRecommendationItem) =>
        item.recent ? (
            <span className="text-caption-medium bg-gray-1 text-gray-6 rounded-full px-8 py-2">
                최근에 먹었어요
            </span>
        ) : null

    return (
        <div className="flex w-full min-w-0 flex-col gap-20 px-20 pt-16 pb-120">
            <div className="flex flex-wrap items-center justify-between gap-8">
                <p className="text-caption-medium text-gray-5 min-w-0 flex-1">
                    내 음식 취향과 최근 3일 동안 먹은 음식을 보고 골랐어요.
                </p>
                <Link
                    to="/recommend/history"
                    className="text-caption-medium text-gray-6 flex min-h-44 items-center underline">
                    지난 추천 보기
                </Link>
            </div>

            <fieldset className="flex flex-col gap-8">
                <legend className="text-body2-semibold mb-8">
                    최근 먹은 메뉴
                </legend>
                <div className="grid grid-cols-2 gap-8">
                    {(
                        [
                            ['EXCLUDE', '빼기'],
                            ['PENALIZE', '뒤로 보내기']
                        ] as const
                    ).map(([mode, text]) => (
                        <label
                            key={mode}
                            className={`rounded-12 text-body2-semibold flex min-h-44 cursor-pointer items-center justify-center border px-8 text-center ${
                                recentMode === mode
                                    ? 'border-primary-main bg-primary-100 text-primary-main'
                                    : 'border-gray-2 text-gray-6 bg-white'
                            }`}>
                            <input
                                type="radio"
                                name="recentMode"
                                value={mode}
                                checked={recentMode === mode}
                                onChange={() => changeMode(mode)}
                                className="sr-only"
                            />
                            {text}
                        </label>
                    ))}
                </div>
            </fieldset>

            {reco.isLoading && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-6">
                    추천 메뉴를 고르는 중…
                </p>
            )}
            {reco.isError && !data && (
                <RecommendFallback
                    message={recommendationFailureMessage(reco.error)}
                    retrying={reco.isFetching}
                    onRetry={() => reco.refetch()}
                />
            )}
            {refresh.isError && data && (
                <RecommendFallback
                    message={`새 추천을 받지 못했어요. ${recommendationFailureMessage(refresh.error)}`}
                    retrying={refreshing}
                    onRetry={doRefresh}
                />
            )}
            {actionError && (
                <p
                    role="alert"
                    className="text-body2-medium text-gray-7 break-words">
                    {actionError}
                </p>
            )}

            {data && !first && (
                <div className="rounded-12 bg-gray-1 flex flex-col gap-12 p-16">
                    <p
                        role="status"
                        className="text-body2-medium text-gray-7">
                        {allItems.length > 0
                            ? '추천 메뉴를 모두 숨겼어요.'
                            : '지금은 추천할 메뉴가 없어요. 식사 사진을 올리면 추천이 정확해져요.'}
                    </p>
                    <Link
                        to="/recommend/menus"
                        className={secondaryAction}>
                        메뉴 직접 고르기
                    </Link>
                </div>
            )}

            {lastHidden && (
                <div className="rounded-12 bg-gray-7 flex items-center justify-between gap-8 px-16 py-4 text-white">
                    <p
                        role="status"
                        className="text-body2-medium min-w-0 break-words">
                        '{lastHidden.label}'을(를) 숨겼어요. 7일 동안 추천하지
                        않아요.
                    </p>
                    <button
                        type="button"
                        onClick={undo}
                        disabled={undoMutation.isPending}
                        className="text-body2-semibold min-h-44 shrink-0 px-8 underline disabled:opacity-50">
                        되돌리기
                    </button>
                </div>
            )}

            {first && (
                <section
                    aria-label="오늘의 추천 메뉴"
                    className="rounded-12 bg-primary-100 flex flex-col gap-6 p-20">
                    <span className="text-caption-medium text-gray-5">
                        오늘은
                    </span>
                    <span className="flex flex-wrap items-center gap-8">
                        <span className="text-title2-bold text-primary-main break-words">
                            {first.label}
                        </span>
                        {recentBadge(first)}
                    </span>
                    <span className="text-caption-medium text-gray-5">
                        어때요?
                    </span>
                    {reasonsOf(first).length > 0 && (
                        <ul className="text-caption-medium text-gray-6 mt-6 flex flex-col gap-2">
                            {reasonsOf(first).map(r => (
                                <li key={r}>· {r}</li>
                            ))}
                        </ul>
                    )}
                    <div className="mt-8">{renderActions(first)}</div>
                </section>
            )}
            {rest.length > 0 && (
                <section
                    aria-label="다른 추천 메뉴"
                    className="flex flex-col gap-8">
                    <h2 className="text-body1-semibold">이런 메뉴도 있어요</h2>
                    <ol className="flex flex-col gap-8">
                        {rest.map((item, i) => (
                            <li
                                key={itemKey(item)}
                                className="rounded-12 shadow-drop-1 flex flex-col gap-8 bg-white px-16 py-12">
                                <div className="flex min-w-0 flex-wrap items-center gap-x-8 gap-y-4">
                                    <span className="text-body2-semibold break-words">
                                        {i + 2}. {item.label}
                                    </span>
                                    {recentBadge(item)}
                                    {reasonsOf(item)[0] && (
                                        <span className="text-caption-medium text-gray-4 min-w-0 break-words">
                                            {reasonsOf(item)[0]}
                                        </span>
                                    )}
                                </div>
                                {renderActions(item)}
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {first && (
                <div className="flex flex-col gap-8">
                    {selected && (
                        <p
                            role="status"
                            className="text-body2-semibold text-gray-7 break-words">
                            '{selected.label}'(으)로 골랐어요.
                        </p>
                    )}
                    {selected && (
                        <Link
                            to={placesPath(selected.label)}
                            className={primaryAction}>
                            이 메뉴 파는 주변 식당 찾기
                        </Link>
                    )}
                    <button
                        type="button"
                        className={selected ? secondaryAction : primaryAction}
                        onClick={() => navigate('/matching')}>
                        {selected
                            ? '친구에게 밥 제안하기'
                            : '이 메뉴로 친구에게 밥 제안하기'}
                    </button>
                </div>
            )}

            {data && (
                <button
                    type="button"
                    className={secondaryAction}
                    disabled={refreshing}
                    aria-busy={refreshing || undefined}
                    onClick={doRefresh}>
                    {refreshing ? '새로 고르는 중…' : '다시 추천'}
                </button>
            )}

            {canRecord && first && (
                <section
                    aria-label="추천 평가"
                    className="flex flex-col gap-8">
                    <h2 className="text-body2-semibold">
                        추천이 도움이 됐나요?
                    </h2>
                    <div className="grid grid-cols-2 gap-8">
                        {(
                            [
                                ['GOOD', '좋아요'],
                                ['BAD', '별로예요']
                            ] as const
                        ).map(([type, text]) => (
                            <button
                                key={type}
                                type="button"
                                aria-pressed={local.rating === type}
                                disabled={rate.isPending}
                                onClick={() => sendRating(type)}
                                className={`rounded-12 text-body2-semibold flex min-h-44 items-center justify-center border px-12 py-10 disabled:opacity-50 ${
                                    local.rating === type
                                        ? 'border-primary-main bg-primary-100 text-primary-main'
                                        : 'border-gray-2 text-gray-7 bg-white'
                                }`}>
                                {text}
                            </button>
                        ))}
                    </div>
                    {thanks && (
                        <p
                            role="status"
                            className="text-caption-medium text-gray-5">
                            알려 줘서 고마워요. 다음 추천에 참고할게요.
                        </p>
                    )}
                </section>
            )}
        </div>
    )
}
