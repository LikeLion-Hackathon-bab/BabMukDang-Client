import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useHeaderConfig } from '@/hooks/useHeader'
import { cn } from '@/lib/utils'

const TABS = [
    { to: '/', label: '홈', end: true },
    { to: '/coupon', label: '쿠폰 확인', end: false },
    { to: '/shop', label: '가게', end: false }
]

// 아래 탭이 있는 첫 화면들. 그 밖(소식 쓰기, 가게 정보 고치기, 문의)은 뒤로 가기만 보인다.
const TAB_PATHS = new Set(['/', '/coupon', '/shop'])

export function OwnerLayout() {
    const { title } = useHeaderConfig()
    const { pathname } = useLocation()
    const navigate = useNavigate()
    const isTab = TAB_PATHS.has(pathname)
    return (
        <div className="w-app mx-auto flex min-h-dvh flex-col bg-white">
            <header className="border-gray-1 sticky top-0 z-40 flex min-h-56 items-center gap-4 border-b bg-white px-20 select-none">
                {!isTab && (
                    <button
                        type="button"
                        aria-label="뒤로 가기"
                        onClick={() =>
                            window.history.length > 1
                                ? navigate(-1)
                                : navigate('/')
                        }
                        className="text-title2-semibold text-gray-8 -ml-12 min-h-44 min-w-44">
                        <span aria-hidden="true">‹</span>
                    </button>
                )}
                <h1 className="text-title2-semibold text-gray-8 min-w-0 truncate">
                    {title}
                </h1>
            </header>
            <main
                className={cn('flex-1 px-20 pt-8', isTab ? 'pb-100' : 'pb-40')}>
                <Outlet />
            </main>
            {isTab && (
                <nav
                    aria-label="사장님 메뉴"
                    className="w-app border-gray-2 fixed bottom-0 left-1/2 z-40 grid -translate-x-1/2 grid-cols-3 border-t bg-white pb-[env(safe-area-inset-bottom)]">
                    {TABS.map(tab => (
                        <NavLink
                            key={tab.to}
                            to={tab.to}
                            end={tab.end}
                            className={({ isActive }) =>
                                cn(
                                    'text-body2-semibold flex min-h-56 items-center justify-center',
                                    isActive ? 'text-gray-8' : 'text-gray-5'
                                )
                            }>
                            {tab.label}
                        </NavLink>
                    ))}
                </nav>
            )}
        </div>
    )
}

// 로그인·신청·심사 화면처럼 아래 탭이 없는 화면 틀
export function PlainLayout({
    title,
    back = false,
    children
}: {
    title: string
    back?: boolean
    children: React.ReactNode
}) {
    const navigate = useNavigate()
    return (
        <div className="w-app mx-auto flex min-h-dvh flex-col bg-white">
            <header className="border-gray-1 sticky top-0 z-40 flex min-h-56 items-center gap-4 border-b bg-white px-20">
                {back && (
                    <button
                        type="button"
                        aria-label="뒤로 가기"
                        onClick={() =>
                            window.history.length > 1
                                ? navigate(-1)
                                : navigate('/')
                        }
                        className="text-title2-semibold text-gray-8 -ml-12 min-h-44 min-w-44">
                        <span aria-hidden="true">‹</span>
                    </button>
                )}
                <h1 className="text-title2-semibold text-gray-8">{title}</h1>
            </header>
            <main className="flex-1 px-20 pt-8 pb-40">{children}</main>
        </div>
    )
}
