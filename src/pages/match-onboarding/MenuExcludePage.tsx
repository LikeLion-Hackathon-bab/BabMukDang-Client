import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { useExcludeChoiceStore } from '@/store/excludeChoiceStore'

import { useSocket } from '@/contexts/SocketContext'
import { TagPerson, ThumbImg } from '@/components'
import { useAuthStore } from '@/store'
import {
    exclusionsFromList,
    splitExclusions,
    type ExclusionsByVoter
} from '@/lib/menuExclusion'

interface Menu {
    code: string
    label: string
}
// 서버는 '누가 뺐는지'(투표한 사람) 기준으로 묶어 보낸다. 메뉴 주인 기준이 아니다
interface ExcludeMenuUpdateItem {
    userId: string
    exclusions: Menu[]
}
type ExcludeMenuUpdate = ExcludeMenuUpdateItem[]

type InitialState = UserRecentMenus[]
interface UserRecentMenus {
    userId: string
    menuList: Menu[]
    // 이 사람이 뺀 메뉴(다시 들어왔을 때 내 선택을 되살린다)
    excludedMenuList?: Menu[]
}

export function MenuExcludePage() {
    const [userRecentMenus, setUserRecentMenus] = useState<InitialState>([])
    const [exclusions, setExclusions] = useState<ExclusionsByVoter>({})
    const { initialState, socket } = useSocket()
    const { userId: currentUserId } = useAuthStore()
    useEffect(() => {
        if (initialState && initialState.stage === 'exclude-menu') {
            const list: InitialState = initialState.initialState ?? []
            setUserRecentMenus(list)
            setExclusions(
                exclusionsFromList(
                    list
                        .filter(u => u.excludedMenuList)
                        .map(u => ({
                            userId: u.userId,
                            exclusions: u.excludedMenuList
                        }))
                )
            )
        }
    }, [initialState])

    useEffect(() => {
        if (!socket) return
        // 방 전체 제외 목록이 한 번에 온다. 그대로 바꿔 끼운다
        const onExclusionUpdated = (data: ExcludeMenuUpdate) => {
            setExclusions(exclusionsFromList(data))
        }
        socket.on('menu-exclusion-updated', onExclusionUpdated)
        return () => {
            socket.off('menu-exclusion-updated', onExclusionUpdated)
        }
    }, [socket])

    const { mine, byOthers, totalOut } = useMemo(
        () => splitExclusions(exclusions, String(currentUserId ?? '')),
        [exclusions, currentUserId]
    )
    // 아래 버튼 이름에 쓴다. 단계를 떠나면 0으로 되돌린다
    const setMineCount = useExcludeChoiceStore(s => s.setMineCount)
    // 그리기 전에 맞춰 둬야 이미 뺀 사람에게 '빼지 않고 넘어가기'가 한 번 깜빡이지 않는다
    useLayoutEffect(() => {
        setMineCount(mine.size)
    }, [mine, setMineCount])
    useEffect(() => () => setMineCount(0), [setMineCount])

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
        <div className="flex flex-col gap-24">
            <ExcludeSummary
                mine={Array.from(mine.values())}
                totalOut={totalOut}
            />
            <div className="flex flex-col gap-30">
                {userRecentMenus.map((user: UserRecentMenus) => (
                    <MenuExcludeList
                        key={user.userId}
                        menuList={user.menuList ?? []}
                        userId={user.userId}
                        mine={mine}
                        byOthers={byOthers}
                    />
                ))}
            </div>
        </div>
    )
}

// 무엇을 하는 단계인지, 지금 몇 개를 골랐는지 한 줄로 알린다
function ExcludeSummary({
    mine,
    totalOut
}: {
    mine: Menu[]
    totalOut: number
}) {
    const others = totalOut - mine.length
    return (
        <div className="rounded-12 flex flex-col gap-4 bg-white px-16 py-12">
            <p
                role="status"
                aria-live="polite"
                className="text-body2-medium text-gray-8">
                {mine.length === 0 ? (
                    '아직 뺀 메뉴가 없어요. 지금은 모두 괜찮아요.'
                ) : (
                    <>
                        <span className="text-primary-700">
                            {mine.length}개
                        </span>
                        를 뺄게요 · {mine.map(m => m.label).join(', ')}
                    </>
                )}
            </p>
            {others > 0 && (
                <p className="text-caption-medium text-gray-5">
                    친구가 뺀 메뉴까지 모두 {totalOut}개가 후보에서 빠져요.
                </p>
            )}
        </div>
    )
}

// 유저 한명의 메뉴 목록
const MenuExcludeList = ({
    menuList,
    userId,
    mine,
    byOthers
}: {
    menuList: Menu[]
    userId: string
    mine: Map<string, Menu>
    byOthers: Set<string>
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
            <ul className="w-app -ml-20 flex h-fit gap-10 overflow-x-auto pr-20 pl-20">
                {menuList.map(menu => (
                    <li key={menu.code}>
                        <ExcludeMenuCard
                            menu={menu}
                            item={categories.find(c => c.id === menu.code)}
                            state={
                                mine.has(menu.code)
                                    ? 'mine'
                                    : byOthers.has(menu.code)
                                      ? 'others'
                                      : 'none'
                            }
                            onClick={() => handleClick(menu)}
                        />
                    </li>
                ))}
            </ul>
        </div>
    )
}

type CardState = 'none' | 'mine' | 'others'

// 누르면 '뺄게요'가 되고 다시 누르면 풀린다. 사진을 어둡게 덮고 X 표시와 글자로 함께 알린다
function ExcludeMenuCard({
    menu,
    item,
    state,
    onClick
}: {
    menu: Menu
    item: Parameters<typeof ThumbImg>[0]['item']
    state: CardState
    onClick: () => void
}) {
    const picked = state === 'mine'
    return (
        <button
            type="button"
            aria-pressed={picked}
            aria-label={`${menu.label} 빼기${
                state === 'others' ? ', 친구가 이미 뺐어요' : ''
            }`}
            onClick={onClick}
            className="flex w-120 cursor-pointer flex-col items-center gap-6">
            <span
                className={`rounded-12 relative block h-120 w-120 overflow-hidden border-2 ${
                    picked ? 'border-gray-8' : 'border-transparent'
                }`}>
                <ThumbImg
                    item={item}
                    size={120}
                    className="!h-full !w-full"
                />
                {state !== 'none' && (
                    <span
                        aria-hidden
                        className={`absolute inset-0 ${
                            picked ? 'bg-black/55' : 'bg-white/55'
                        }`}
                    />
                )}
                {/* 오른쪽 위 표시: 안 고름은 빈 원, 고름은 X */}
                <span
                    aria-hidden
                    className={`absolute top-8 right-8 flex h-24 w-24 items-center justify-center rounded-full border-2 ${
                        picked
                            ? 'bg-gray-8 border-white'
                            : 'border-white bg-black/20'
                    }`}>
                    {picked && <XMark />}
                </span>
                {picked && (
                    <span
                        aria-hidden
                        className="text-body2-semibold absolute inset-x-0 bottom-10 text-center text-white">
                        뺄게요
                    </span>
                )}
            </span>
            <span
                className={`text-caption-medium ${
                    state === 'none'
                        ? 'text-gray-8'
                        : 'text-gray-5 line-through'
                }`}>
                {menu.label}
            </span>
            {state === 'others' && (
                <span
                    aria-hidden
                    className="text-caption-medium text-gray-5 -mt-4">
                    친구가 뺐어요
                </span>
            )}
        </button>
    )
}

function XMark() {
    return (
        <svg
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none">
            <path
                d="M2.5 2.5l7 7M9.5 2.5l-7 7"
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
            />
        </svg>
    )
}
