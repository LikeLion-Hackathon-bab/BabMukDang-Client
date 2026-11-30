import { useEffect, useState } from 'react'

import { useSocket } from '@/contexts/SocketContext'
import { TagPerson, OnboardingHeader, ThumbImg } from '@/components'
import { useAuthStore } from '@/store'

interface Menu {
    code: string
    label: string
}
interface ExcludeMenuUpdateItem {
    userId: string
    exclusions: Menu[]
}
type ExcludeMenuUpdate = ExcludeMenuUpdateItem[]

type InitialState = UserRecentMenus[]
interface UserRecentMenus {
    userId: string
    menuList: Menu[]
    excludedMenuList?: Menu[]
}
export function MenuExcludePage() {
    const [userRecentMenus, setUserRecentMenus] = useState<InitialState>([])
    const { initialState, socket } = useSocket()
    useEffect(() => {
        if (initialState && initialState.stage === 'exclude-menu') {
            setUserRecentMenus(initialState.initialState)
        }
    }, [initialState])

    useEffect(() => {
        if (!socket) return
        const onExclusionUpdated = (data: ExcludeMenuUpdate) => {
            setUserRecentMenus(prev =>
                prev.map(item => {
                    const updateItem = data.find(
                        update => update.userId === item.userId
                    )
                    if (updateItem) {
                        return {
                            ...item,
                            excludedMenuList: updateItem.exclusions
                        }
                    }
                    return item
                })
            )
        }
        socket.on('menu-exclusion-updated', onExclusionUpdated)
        return () => {
            socket.off('menu-exclusion-updated', onExclusionUpdated)
        }
    }, [socket])
    // 모두 기록이 없으면 사람마다 '기록이 없어요'를 늘어놓지 않고 한 장으로 알린다(C-RM2)
    const allEmpty =
        userRecentMenus.length > 0 &&
        userRecentMenus.every(u => (u.menuList ?? []).length === 0)
    if (allEmpty)
        return (
            <div
                role="status"
                className="rounded-12 flex flex-col items-center gap-8 bg-white p-24 text-center">
                <p className="text-body1-medium text-gray-7">
                    아직 최근에 먹은 메뉴 기록이 없어요.
                </p>
                <p className="text-caption-medium text-gray-5">
                    밥 인증을 하면 다음 약속부터 기록이 쌓여요.
                </p>
            </div>
        )
    return (
        <>
            <div className="flex flex-col gap-30">
                {userRecentMenus.length > 0 &&
                    userRecentMenus.map((user: UserRecentMenus, index) => (
                        <MenuExcludeList
                            key={index}
                            menuList={user.menuList}
                            userId={user.userId}
                            excludedMenuList={user.excludedMenuList}
                        />
                    ))}
            </div>
        </>
    )
}

// 유저 한명의 메뉴 목록
const MenuExcludeList = ({
    menuList,
    userId,
    excludedMenuList
}: {
    menuList: Menu[]
    userId: string
    excludedMenuList?: Menu[]
}) => {
    const { categories, socket, participants, withSeq } = useSocket()
    const { userId: currentUserId } = useAuthStore()
    // 서버 userId 대신 참가자 이름을 보인다(16번 검증 R-4, F52)
    const name =
        participants.find(p => String(p.userId) === String(userId))?.username ||
        (String(userId) === String(currentUserId) ? '나' : '참여자')
    const handleClick = (menu: Menu) => {
        socket?.emit('exclude-menu', withSeq(menu))
    }
    // 서버에서 온 exclusions 는 menuList 와 다른 객체라 code 로 비교한다(16번 검증 R-3, F52)
    const isExcluded = (menu: Menu) =>
        Boolean(excludedMenuList?.some(m => m.code === menu.code))
    return (
        <div className="flex flex-col gap-10">
            <TagPerson
                name={name}
                className="w-fit px-18"
            />
            {menuList.length === 0 && (
                <p className="text-caption-medium text-gray-5">
                    최근에 먹은 메뉴 기록이 없어요.
                </p>
            )}
            <div className="w-app -ml-20 flex h-fit gap-10 overflow-x-auto pl-20">
                {menuList.map(menu => (
                    <div
                        key={menu.code}
                        className="flex flex-col items-center gap-8">
                        <div className="h-120 w-120 flex-shrink-0">
                            <ThumbImg
                                item={categories.find(
                                    category => category.id === menu.code
                                )}
                                size={120}
                                onClick={() => handleClick(menu)}
                                ariaLabel={`${menu.label} 제외`}
                                isExcluded={isExcluded(menu)}
                            />
                        </div>
                        <span className="text-caption-medium text-gray-8">
                            {menu.label}
                        </span>
                    </div>
                ))}
            </div>
        </div>
    )
}
