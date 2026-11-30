import { useEffect, useState } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { MenuCard, OnboardingHeader } from '@/components'
import { useAuthStore } from '@/store'
import { isAiRecommended } from '@/lib/menuRecommendation'

export interface MenuRecommendationDto {
    code: number
    label: string
    // 새 Socket: AI 추천이면 true, 기본 메뉴면 false. 없을 수 있다(lib/menuRecommendation)
    recommended?: boolean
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
    const { initialState, categories, socket, withSeq } = useSocket()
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
        }
    }, [initialState])

    const handleSelectPeople = (index: number) => {
        socket?.emit(
            'pick-menu',
            withSeq({ menuId: menuRecommendations[index].label })
        )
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
    return (
        <>
            {/* 시안 1732:6260 'AI가 메뉴 추천을 했어요!' */}
            {hasAiPick && (
                <p className="text-body2-semibold text-primary-700 mb-16">
                    AI가 메뉴 추천을 했어요!
                </p>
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
        </>
    )
}
