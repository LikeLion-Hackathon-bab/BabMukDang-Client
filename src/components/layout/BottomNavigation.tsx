import { Link, useLocation } from 'react-router-dom'
import { useBottomNavStore } from '@/store/bottomNavStore'
import { COLORS } from '@/constants/colors'
import { useVirtualKeyboardOpen } from '@/hooks/useVirtualKeyboardOpen'

interface BottomNavigationProps {
    items?: Array<{
        path: string
        label: string
        icon: React.ElementType
    }>
}
export function BottomNavigation({ items }: BottomNavigationProps) {
    const location = useLocation()
    const bottomNavConfig = useBottomNavStore(state => state.config)
    // 가상 키보드가 열리면 고정 내비가 입력란을 가리지 않도록 숨긴다.
    const keyboardOpen = useVirtualKeyboardOpen()

    // items prop이 제공되면 우선 사용, 아니면 Zustand 스토어의 items 사용
    const finalItems = items || bottomNavConfig.items || []

    if (!bottomNavConfig.visible || keyboardOpen) {
        return null
    }

    return (
        // 높이는 rem(h-90 = 5.625rem, BOTTOM_NAVIGATION_HEIGHT와 같은 값)이라 글자 크기를 키우면 함께 커진다.
        // 항목은 같은 폭(flex-1)으로 나눠 글자 200%에서도 '내 밥그릇'이 화면 밖으로 밀리지 않게 한다.
        <nav
            aria-label="주요 메뉴"
            className="fixed right-0 bottom-0 left-0 z-500 h-90 border-t border-gray-200 bg-white px-8 pt-10">
            <div className="flex">
                {finalItems.map(item => {
                    const active = location.pathname === item.path
                    return (
                        <Link
                            replace
                            key={item.path}
                            to={item.path}
                            aria-current={active ? 'page' : undefined}
                            className="flex min-h-44 min-w-0 flex-1 flex-col items-center gap-4 rounded-lg text-center break-keep">
                            <item.icon
                                aria-hidden="true"
                                className="size-24 min-h-24 min-w-24"
                                strokecolor={
                                    active ? COLORS.primaryMain : COLORS.gray3
                                }
                                bgcolor={
                                    active ? COLORS.primary200 : COLORS.white
                                }
                            />
                            <span
                                className={`text-caption-medium ${
                                    active ? 'text-primary-main' : 'text-gray-5'
                                }`}>
                                {item.label}
                            </span>
                        </Link>
                    )
                })}
            </div>
        </nav>
    )
}
