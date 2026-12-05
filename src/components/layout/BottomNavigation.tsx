import { useLayoutEffect, useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useBottomNavStore } from '@/store/bottomNavStore'
import { COLORS } from '@/constants/colors'
import { useVirtualKeyboardOpen } from '@/hooks/useVirtualKeyboardOpen'
import {
    BOTTOM_NAV_HEIGHT_VAR,
    BOTTOM_NAV_RESIZE_EVENT
} from './bottomNavHeight'
import { hidesBottomNav, sectionTabOf } from './navRules'
import { notifyTabReselect } from './tabReselect'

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
    const navRef = useRef<HTMLElement>(null)

    // items prop이 제공되면 우선 사용, 아니면 Zustand 스토어의 items 사용
    const finalItems = items || bottomNavConfig.items || []

    // 화면이 직접 숨긴 경우(store) + 경로 규칙(navRules: 입력·전송·가입·조율방 등) + 키보드
    const hidden =
        !bottomNavConfig.visible ||
        hidesBottomNav(location.pathname) ||
        keyboardOpen
    const sectionTab = sectionTabOf(location.pathname)
    useLayoutEffect(() => {
        const nav = navRef.current
        if (hidden || !nav) return
        const root = document.documentElement
        const publish = () => {
            const h = Math.round(nav.getBoundingClientRect().height)
            if (root.style.getPropertyValue(BOTTOM_NAV_HEIGHT_VAR) === `${h}px`)
                return
            root.style.setProperty(BOTTOM_NAV_HEIGHT_VAR, `${h}px`)
            window.dispatchEvent(new Event(BOTTOM_NAV_RESIZE_EVENT))
        }
        publish()
        const ro =
            typeof ResizeObserver === 'undefined'
                ? null
                : new ResizeObserver(publish)
        ro?.observe(nav)
        return () => {
            ro?.disconnect()
            root.style.removeProperty(BOTTOM_NAV_HEIGHT_VAR)
            window.dispatchEvent(new Event(BOTTOM_NAV_RESIZE_EVENT))
        }
    }, [hidden])

    if (hidden) {
        return null
    }

    return (
        // 높이는 내용에 맞추되 최소 90px(피그마 값, 기본 글자에서는 전과 같음). 예전처럼 rem 고정 높이(h-90)면
        // 글자 200%에서 180px이 되어 아래 70px가 빈 채로 화면을 가렸다. 실제 높이는 위 effect가 CSS 변수로 알린다.
        // 항목은 같은 폭(flex-1)으로 나눠 글자 200%에서도 '내 밥그릇'이 화면 밖으로 밀리지 않게 한다.
        <nav
            ref={navRef}
            aria-label="주요 메뉴"
            style={{ minHeight: 90 }}
            className="inset-x-app fixed bottom-0 z-500 border-t border-gray-200 bg-white px-8 pt-10 pb-[max(10px,env(safe-area-inset-bottom))]">
            <div className="flex">
                {finalItems.map(item => {
                    const current = location.pathname === item.path
                    // 탭의 하위 화면(예: 내 밥그릇 > 설정)에서도 탭을 강조한다(navRules). 그 화면 자체는 아니므로 aria-current 는 'true'.
                    const inSection = !current && sectionTab === item.path
                    const active = current || inSection
                    return (
                        <Link
                            replace
                            key={item.path}
                            to={item.path}
                            // 이미 그 탭 첫 화면이면 화면에 알린다(홈은 맨 위로 + 새로고침, C-PTR1)
                            // 새 탭으로 여는 클릭(Ctrl·Cmd·Shift·가운데 버튼)은 빼고
                            onClick={e => {
                                if (
                                    current &&
                                    e.button === 0 &&
                                    !e.metaKey &&
                                    !e.ctrlKey &&
                                    !e.shiftKey &&
                                    !e.altKey
                                )
                                    notifyTabReselect(item.path)
                            }}
                            aria-current={
                                current
                                    ? 'page'
                                    : inSection
                                      ? 'true'
                                      : undefined
                            }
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
                                    active ? 'text-primary-700' : 'text-gray-5'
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
