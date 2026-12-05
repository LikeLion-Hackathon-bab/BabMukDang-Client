import { useEffect, useState } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { MenuCard, OnboardingHeader } from '@/components'
import { ConfirmDialog } from '@/components/shared/SheetDialog'
import { LoadingSkeleton, SkeletonBlock } from '@/components/shared/Skeleton'
import { useResolvedPlace } from '@/hooks/useResolvedPlace'
import { useAuthStore } from '@/store'
import { isAiRecommended, menuPlaceOf } from '@/lib/menuRecommendation'
import { MENU_LIMIT_COPY, MENU_PICK_LIMIT } from '@/lib/roomNotice'
import { ActionToast } from '@/components/features/profile/ActionToast'

export interface MenuRecommendationDto {
    code: number
    label: string
    // 새 Socket: AI 추천이면 true, 기본 메뉴면 false. 없을 수 있다(lib/menuRecommendation)
    recommended?: boolean
    // 약속 장소 식당 종류에 맞춰 먼저 올린 메뉴(새 Socket)
    fitsPlace?: boolean
}
interface initialState {
    availableMenus: MenuRecommendationDto[]
    menuPerUserSelections: Map<string, string[]>
}
interface MenuRecommendation extends MenuRecommendationDto {
    selectedUsers?: string[]
}

type MenuPickUpdate = {
    menuId: string
    selectedUsers: string[]
}[]
export function MenuPage() {
    const { initialState, categories, socket, withSeq, rerollMenu } =
        useSocket()
    // 남은 다시 추천받기 횟수. 옛 Socket 은 보내지 않아 버튼을 숨긴다(C-RM3)
    const [rerollsLeft, setRerollsLeft] = useState<number | null>(null)
    // 다시 추천받는 중(새 메뉴판이 올 때까지 자리만 보인다)
    const [rerolling, setRerolling] = useState(false)
    // 약속 장소가 식당이면 {ref, placeLabel, label}. 식당이 아닌 장소는 null
    const [place, setPlace] = useState<ReturnType<typeof menuPlaceOf>>(null)
    // 식당 이름은 화면이 카카오에서 다시 찾는다. 못 찾으면 사용자가 친 검색어
    const { place: placeFound } = useResolvedPlace(place?.ref)
    const placeName = placeFound?.name || place?.placeLabel
    // 참여자 중 알레르기가 있어 메뉴를 걸렀는지(새 Socket). 옛 Socket 은 보내지 않아 안내를 숨긴다
    const [allergyFiltered, setAllergyFiltered] = useState(false)
    const [confirming, setConfirming] = useState(false)
    const { userId } = useAuthStore()
    const [menuRecommendations, setMenuRecommendations] = useState<
        MenuRecommendation[]
    >([])
    useEffect(() => {
        if (initialState && initialState.stage === 'menu') {
            setMenuRecommendations(
                initialState.initialState
                    .availableMenus as MenuRecommendationDto[]
            )
            const menuPerUserSelections =
                initialState.initialState.menuPerUserSelections
            setMenuPerUserSelections(menuPerUserSelections)
            const left = (
                initialState.initialState as { rerollsLeft?: unknown }
            ).rerollsLeft
            setRerollsLeft(typeof left === 'number' ? left : null)
            setPlace(menuPlaceOf(initialState.initialState))
            setAllergyFiltered(
                (initialState.initialState as { allergyFiltered?: unknown })
                    .allergyFiltered === true
            )
            setRerolling(false)
        }
    }, [initialState])

    // 누가 다시 추천받으면 방 모두의 메뉴판을 비우고 새 메뉴판을 기다린다
    useEffect(() => {
        if (!socket) return
        const onStage = (data?: { stage?: string; reason?: string }) => {
            if (data?.stage !== 'menu' || data.reason !== 'menu-reroll') return
            setRerolling(true)
            setMenuRecommendations([])
        }
        socket.on('stage-changed', onStage)
        return () => {
            socket.off('stage-changed', onStage)
        }
    }, [socket])

    const someonePicked = menuRecommendations.some(
        m => (m.selectedUsers ?? []).length > 0
    )
    const startReroll = () => {
        setConfirming(false)
        setRerolling(true)
        rerollMenu()
    }
    // 고른 사람이 있으면 지워진다는 것을 먼저 묻는다. 아무도 안 골랐으면 바로 한다
    const onClickReroll = () => {
        if (someonePicked) setConfirming(true)
        else startReroll()
    }
    // 거절(한도·준비 끝)되면 메뉴판이 그대로라 기다림 표시만 푼다
    useEffect(() => {
        if (!socket) return
        // 속도 제한·서버 오류처럼 reason 이 reroll- 이 아니어도 event 가 reroll-menu 면 푼다
        const onRejected = (data?: { reason?: string; event?: string }) => {
            if (
                data?.event === 'reroll-menu' ||
                (typeof data?.reason === 'string' &&
                    data.reason.startsWith('reroll-'))
            )
                setRerolling(false)
        }
        socket.on('action-rejected', onRejected)
        return () => {
            socket.off('action-rejected', onRejected)
        }
    }, [socket])

    // 이미 3개 골랐으면 새 메뉴는 서버에 보내지 않고 바로 알린다. 고른 것을 다시 눌러 취소하는 것은 된다
    const [limitNotice, setLimitNotice] = useState<string | null>(null)
    const handleSelectPeople = (index: number) => {
        const target = menuRecommendations[index]
        const mine = (m: MenuRecommendation) =>
            userId != null && (m.selectedUsers ?? []).includes(userId)
        if (
            !mine(target) &&
            menuRecommendations.filter(mine).length >= MENU_PICK_LIMIT
        ) {
            setLimitNotice(MENU_LIMIT_COPY)
            return
        }
        socket?.emit('pick-menu', withSeq({ menuId: target.label }))
    }

    const setMenuPerUserSelections = (data: MenuPickUpdate) => {
        setMenuRecommendations(prev =>
            prev.map(item => {
                const updateItem = data.find(
                    update => update.menuId === item.label
                )
                if (updateItem) {
                    return {
                        ...item,
                        selectedUsers: updateItem.selectedUsers
                    }
                }
                return item
            })
        )
    }

    useEffect(() => {
        if (!socket) return
        // 소켓이 다시 만들어지거나 화면을 떠나면 이 핸들러만 뗀다(리뷰 S2, client-stability 제안 2)
        const onPickUpdated = (data: MenuPickUpdate) =>
            setMenuPerUserSelections(data)
        socket.on('menu-pick-updated', onPickUpdated)
        return () => {
            socket.off('menu-pick-updated', onPickUpdated)
        }
    }, [socket])
    const hasAiPick = menuRecommendations.some(isAiRecommended)
    const showPlace = place && menuRecommendations.some(m => m.fitsPlace)
    const canReroll = rerollsLeft !== null && rerollsLeft > 0
    return (
        <>
            {(hasAiPick || canReroll) && (
                <div className="mb-16 flex min-h-44 flex-row items-center justify-between gap-8">
                    {/* 시안 1732:6260 자리. 실제로 하는 일(취향 순서·알레르기 거르기)대로 쓴다 */}
                    {hasAiPick ? (
                        <p className="text-body2-semibold text-primary-700">
                            모두의 취향과 알레르기를 반영한 메뉴판이에요
                        </p>
                    ) : (
                        <span />
                    )}
                    {canReroll && (
                        <button
                            type="button"
                            disabled={rerolling}
                            onClick={onClickReroll}
                            className="text-gray-6 min-h-44 shrink-0 px-4 text-[13px] font-medium disabled:opacity-40">
                            <span aria-hidden="true">↻ </span>
                            다시 추천받기
                            {/* 처음엔 횟수를 숨기고, 한 번 쓴 뒤부터 남은 횟수를 보인다 */}
                            {rerollsLeft === 1 && ' · 1번 남음'}
                        </button>
                    )}
                </div>
            )}
            {showPlace && (
                // 식당 메뉴판을 아는 것이 아니라 식당 종류로 고른 것이라 '어울리는 메뉴'라고 쓴다
                <p className="text-caption-medium text-gray-6 mb-16 break-keep">
                    ‘{placeName}’({place.label})에 어울리는 메뉴를 먼저 보여
                    드려요.
                </p>
            )}
            {allergyFiltered && menuRecommendations.length > 0 && (
                // 재료표가 아니라 메뉴 이름으로 짐작한 것이라 그렇게 밝힌다. 누구 알레르기인지는 쓰지 않는다
                <p className="text-caption-medium text-gray-6 mb-16 break-keep">
                    참여자 알레르기를 메뉴 이름으로 짐작해 걸렀어요. 주문 전에
                    식당에 확인해 주세요.
                </p>
            )}
            {rerolling && menuRecommendations.length === 0 && (
                <LoadingSkeleton text="메뉴를 새로 추천받는 중…">
                    <div className="grid grid-cols-3 gap-10">
                        {Array.from({ length: 6 }, (_, i) => (
                            <div
                                key={i}
                                className="flex flex-col items-center gap-8">
                                <SkeletonBlock className="rounded-12 aspect-[6/7] w-full" />
                                <SkeletonBlock className="h-14 w-56" />
                            </div>
                        ))}
                    </div>
                </LoadingSkeleton>
            )}
            {confirming && (
                <ConfirmDialog
                    title="메뉴를 다시 추천받을까요?"
                    description="지금까지 고른 메뉴가 모두 지워져요."
                    confirmText="다시 추천받기"
                    onConfirm={startReroll}
                    onClose={() => setConfirming(false)}
                />
            )}
            <div className="grid grid-cols-3 gap-10">
                {menuRecommendations.map((menu, index) => (
                    <MenuCard
                        key={index}
                        selectedUsers={menu?.selectedUsers}
                        menuName={menu.label}
                        category={categories.find(
                            item => item.name === menu.label
                        )}
                        onClick={() => handleSelectPeople(index)}
                        currentUser={userId}
                    />
                ))}
            </div>
            <ActionToast
                message={limitNotice}
                onClose={() => setLimitNotice(null)}
            />
        </>
    )
}
