import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'

import { useHeader } from '@/hooks'
import {
    getMenuRecommendation,
    getMyMenuRecommendation,
    recommendationFailureMessage,
    removeRating,
    selectRecommendedMenu,
    sendRecommendationFeedback,
    undoNotInterested,
    type MenuRecommendationItem,
    type RecentMode,
    type RecommendationRating
} from '@/apis/recommendation'
import { RecommendFallback } from '@/components/features/recommend/RecommendFallback'
import {
    placesPath,
    primaryAction,
    recommendationKey,
    secondaryLargeAction
} from '@/components/features/recommend/recommendLinks'
import { menuRecommendationBasis } from '@/lib/menuRecommendationBasis'
import {
    menuInviteDraft,
    saveInviteDraft
} from '@/components/features/matching/invitation/sendFlow'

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
    // 사용자가 이 추천에서 무엇이든 바꿨는지(늦게 온 상세로 덮지 않기)
    touched: boolean
}
const emptyLocal = (id: number | undefined): LocalState => ({
    id,
    hidden: [],
    selected: null,
    rating: null,
    touched: false
})

const itemKey = (item: MenuRecommendationItem) => item.code ?? item.label

// SCR-24 AI 메뉴 추천: 선호·비선호·알레르기·최근 72시간 식사를 반영한 개인 메뉴 후보.
// 반영할 정보가 없는 새 계정이면 서버가 personalized=false 를 주고, 안내 문구도 그에 맞춘다.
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
    // 늦게 온 응답이 '다시 추천'으로 바뀐 화면을 덮지 않게 현재 id 를 같이 본다.
    const currentId = useRef(recId)
    currentId.current = recId
    const isCurrent = (id: number | undefined) => id === currentId.current
    const updateLocalFor = (
        id: number | undefined,
        fn: (prev: LocalState) => Partial<LocalState>,
        byUser = false
    ) =>
        setLocalState(prev => {
            const base =
                prev.id === id ? prev : isCurrent(id) ? emptyLocal(id) : null
            if (!base) return prev
            return { ...base, ...fn(base), touched: base.touched || byUser }
        })

    useEffect(() => {
        const d = detail.data
        if (!d || d.recommendationId !== recId) return
        setLocalState(prev => {
            // 상세가 늦게 오면 그사이 사용자가 바꾼 것을 지우지 않는다.
            if (prev.id === recId && prev.touched) return prev
            return {
                id: recId,
                hidden: d.feedback?.notInterested ?? [],
                selected: d.selected
                    ? { code: d.selected.code, label: d.selected.label }
                    : null,
                rating: d.feedback?.rating ?? null,
                touched: false
            }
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
    const errorFor = (id: number, message: string) => {
        if (isCurrent(id)) setActionError(message)
    }

    const touchHistory = () =>
        cache.invalidateQueries({
            queryKey: ['menu-recommendation', 'history']
        })

    // isPending 은 다음 렌더에야 바뀐다. 빠른 두 번 누름은 ref 로 막는다.
    const inFlight = useRef(new Set<string>())
    const once = (key: string, run: () => Promise<unknown>) => {
        if (inFlight.current.has(key)) return
        inFlight.current.add(key)
        run().finally(() => inFlight.current.delete(key))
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
        once('refresh', () => {
            setActionError('')
            return refresh.mutateAsync(recentMode).catch(() => {})
        })
    }

    // mutate 의 호출별 콜백은 마지막 호출에만 불린다. 호출마다 결과를 받도록 mutateAsync 를 쓴다.
    const select = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            selectRecommendedMenu(id, code),
        onSuccess: touchHistory
    })
    const choose = (item: MenuRecommendationItem) => {
        const id = recId
        const code = item.code
        const pick = () =>
            updateLocalFor(
                id,
                () => ({ selected: { code: item.code, label: item.label } }),
                true
            )
        // 옛 서버(기록 없음)면 화면에서만 고른다.
        if (id == null || !code) {
            pick()
            return
        }
        const prev = local.selected
        once(`select:${id}`, () => {
            setActionError('')
            pick()
            return select
                .mutateAsync({ id, code })
                .then(d => {
                    const s = d?.selected
                    if (s)
                        updateLocalFor(id, () => ({
                            selected: { code: s.code, label: s.label }
                        }))
                })
                .catch(() => {
                    updateLocalFor(id, () => ({ selected: prev }))
                    errorFor(
                        id,
                        '메뉴를 고르지 못했어요. 잠시 후 다시 시도해 주세요.'
                    )
                })
        })
    }

    const hideMutation = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            sendRecommendationFeedback(id, 'NOT_INTERESTED', code),
        onSuccess: touchHistory
    })
    // 숨기기 요청이 끝났는지(성공 true). 되돌리기는 이것을 기다린 뒤 DELETE 를 보낸다.
    const hideRequests = useRef(new Map<string, Promise<boolean>>())
    const undone = useRef(new Set<string>())
    const hide = (item: MenuRecommendationItem) => {
        const id = recId
        const code = item.code
        if (id == null || !code) return
        const key = `${id}:${code}`
        if (hideRequests.current.has(key)) return
        setActionError('')
        undone.current.delete(key)
        // 누르자마자 목록에서 뺀다. 실패하면 되돌린다.
        updateLocalFor(
            id,
            prev => ({
                hidden: prev.hidden.includes(code)
                    ? prev.hidden
                    : [...prev.hidden, code],
                selected: prev.selected?.code === code ? null : prev.selected
            }),
            true
        )
        setLastHidden({ code, label: item.label })
        const request = hideMutation.mutateAsync({ id, code }).then(
            () => true,
            () => {
                updateLocalFor(id, prev => ({
                    hidden: prev.hidden.filter(c => c !== code)
                }))
                if (!isCurrent(id)) return false
                setLastHidden(last => (last?.code === code ? null : last))
                // 이미 되돌린 것이면 결과가 같아 알리지 않는다.
                if (!undone.current.has(key))
                    setActionError(
                        `'${item.label}'을(를) 숨기지 못했어요. 잠시 후 다시 시도해 주세요.`
                    )
                return false
            }
        )
        hideRequests.current.set(key, request)
        request.finally(() => hideRequests.current.delete(key))
    }

    const undoMutation = useMutation({
        mutationFn: ({ id, code }: { id: number; code: string }) =>
            undoNotInterested(id, code),
        onSuccess: touchHistory
    })
    const undo = () => {
        const id = recId
        const target = lastHidden
        if (id == null || !target?.code) return
        const code = target.code
        const key = `${id}:${code}`
        once(`undo:${key}`, async () => {
            setActionError('')
            undone.current.add(key)
            updateLocalFor(
                id,
                prev => ({ hidden: prev.hidden.filter(c => c !== code) }),
                true
            )
            setLastHidden(null)
            // POST 가 끝난 뒤 DELETE 를 보낸다. POST 가 실패했으면 지울 것이 없다.
            const hidden = await (hideRequests.current.get(key) ??
                Promise.resolve(true))
            if (!hidden) return
            try {
                await undoMutation.mutateAsync({ id, code })
            } catch {
                updateLocalFor(id, prev => ({
                    hidden: prev.hidden.includes(code)
                        ? prev.hidden
                        : [...prev.hidden, code]
                }))
                if (!isCurrent(id)) return
                setLastHidden(target)
                setActionError('되돌리지 못했어요. 잠시 후 다시 시도해 주세요.')
            }
        })
    }

    // 엄지 버튼처럼: 하나만 고르고, 다른 쪽을 누르면 바뀌고, 고른 것을 다시 누르면 취소.
    const rate = useMutation({
        mutationFn: ({
            id,
            type,
            cancel
        }: {
            id: number
            type: RecommendationRating
            cancel: boolean
        }) =>
            cancel
                ? removeRating(id, type)
                : sendRecommendationFeedback(id, type),
        onSuccess: touchHistory
    })
    const sendRating = (type: RecommendationRating) => {
        const id = recId
        if (id == null) return
        const prev = local.rating
        const cancel = prev === type
        once(`rate:${id}`, () => {
            setActionError('')
            updateLocalFor(id, () => ({ rating: cancel ? null : type }), true)
            if (cancel) setThanks(false)
            return rate
                .mutateAsync({ id, type, cancel })
                .then(() => {
                    if (isCurrent(id)) setThanks(!cancel)
                })
                .catch(() => {
                    updateLocalFor(id, () => ({ rating: prev }))
                    if (cancel && isCurrent(id)) setThanks(true)
                    errorFor(
                        id,
                        cancel
                            ? '의견을 취소하지 못했어요. 잠시 후 다시 시도해 주세요.'
                            : '의견을 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
                    )
                })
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
    const basis = menuRecommendationBasis(
        data?.personalized,
        data?.tasteApplied
    )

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
                    disabled={
                        select.isPending && select.variables?.id === recId
                    }
                    onClick={() => choose(item)}
                    className={`rounded-12 text-body2-semibold min-h-44 flex-1 px-12 py-10 disabled:opacity-50 ${
                        isSelected
                            ? 'bg-primary-700 text-white'
                            : 'border-primary-main text-primary-700 border bg-white'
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
            <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-8">
                    <p className="text-caption-medium text-gray-5 min-w-0 flex-1">
                        {first ? basis.text : null}
                    </p>
                    <Link
                        to="/recommend/history"
                        className="text-caption-medium text-gray-6 flex min-h-44 items-center underline">
                        지난 추천 보기
                    </Link>
                </div>
                {first && data?.degraded && (
                    // 추천 서버 대신 기본 후보에서 고른 결과. 고정 안내라 토스트가 아니라 목록 위 작은 글씨로 둔다
                    <p className="text-caption-medium text-gray-5">
                        지금은 기본 추천을 보여 드려요.
                    </p>
                )}
                {first && data?.allergyFiltered && (
                    <p
                        role="note"
                        className="text-caption-medium text-gray-6 rounded-12 bg-white px-12 py-8">
                        등록한 알레르기 재료가 든 메뉴는 뺐어요. 재료는 메뉴
                        이름으로 추정한 거라 식당마다 다를 수 있으니, 주문 전에
                        꼭 확인해 주세요.
                    </p>
                )}
                {first && basis.askTaste && (
                    <button
                        type="button"
                        className="text-caption-medium text-primary-700 self-start py-8 underline"
                        onClick={() => navigate('/profile-edit')}>
                        음식 취향 등록하기
                    </button>
                )}
            </div>

            <fieldset
                className="flex flex-col gap-8"
                aria-describedby="recentModeHelp">
                <legend className="text-body2-semibold mb-8">
                    최근 먹은 메뉴도 추천할까요?
                </legend>
                <div className="grid grid-cols-2 gap-8">
                    {(
                        [
                            ['EXCLUDE', '빼 주세요'],
                            ['PENALIZE', '추천해도 돼요']
                        ] as const
                    ).map(([mode, text]) => (
                        <label
                            key={mode}
                            className={`rounded-12 text-body2-semibold has-[:focus-visible]:outline-primary-main flex min-h-44 cursor-pointer items-center justify-center border px-8 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                                recentMode === mode
                                    ? 'border-primary-main bg-primary-100 text-primary-700'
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
                {/* 고른 버튼이 실제로 무엇을 하는지 한 줄로 알린다 */}
                <p
                    id="recentModeHelp"
                    className="text-caption-medium text-gray-5 break-keep">
                    {recentMode === 'EXCLUDE'
                        ? '최근 먹은 메뉴는 추천에서 빠져요.'
                        : '최근 먹은 메뉴도 나와요. 다른 메뉴를 먼저 보여 줘요.'}
                </p>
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
                        className={secondaryLargeAction}>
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
                                        <span className="text-caption-medium text-gray-5 min-w-0 break-words">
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

            {data && (
                // 행동 버튼은 한 묶음: 높이·글씨 크기를 같게, 주 버튼만 채운 색
                <div className="flex flex-col gap-8">
                    {first && selected && (
                        <p
                            role="status"
                            className="text-body2-semibold text-gray-7 break-words">
                            '{selected.label}'(으)로 골랐어요.
                        </p>
                    )}
                    {first && selected && (
                        <Link
                            to={placesPath(selected.label)}
                            className={primaryAction}>
                            이 메뉴 파는 주변 식당 찾기
                        </Link>
                    )}
                    {first && selected && (
                        <button
                            type="button"
                            className={secondaryLargeAction}
                            onClick={() => {
                                // 친구를 고른 뒤 초대 문구에 이 메뉴가 들어간다.
                                saveInviteDraft(menuInviteDraft(selected.label))
                                navigate('/matching?tab=invitation')
                            }}>
                            이 메뉴로 친구 초대하기
                        </button>
                    )}
                    <button
                        type="button"
                        className={secondaryLargeAction}
                        disabled={refreshing}
                        aria-busy={refreshing || undefined}
                        onClick={doRefresh}>
                        {refreshing ? '새로 고르는 중…' : '다른 메뉴 추천받기'}
                    </button>
                    {data.exhausted && !refreshing && (
                        <div className="flex flex-wrap items-center gap-x-8">
                            <p
                                role="status"
                                className="text-caption-medium text-gray-5">
                                지금 조건으로는 더 보여 드릴 메뉴가 없어요.
                            </p>
                            <Link
                                to="/profile-edit"
                                className="text-caption-medium text-gray-6 flex min-h-44 items-center underline">
                                취향·알레르기 수정하기
                            </Link>
                        </div>
                    )}
                </div>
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
                                disabled={
                                    rate.isPending &&
                                    rate.variables?.id === recId
                                }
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
                            알려 줘서 고마워요.
                        </p>
                    )}
                </section>
            )}
        </div>
    )
}
