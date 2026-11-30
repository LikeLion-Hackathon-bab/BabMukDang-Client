import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { useHeader } from '@/hooks'
import { SETTINGS_MENU, SETTINGS_SECTIONS, type SettingsMenuItem } from './menu'
import { useLogoutAccount } from './useLogoutAccount'
import { useAdminMe } from '@/query/adminQuery'

const rowClass =
    'flex min-h-52 w-full items-center justify-between px-20 text-left text-body1-medium'

function Chevron() {
    return (
        <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="text-gray-4 shrink-0">
            <path
                d="M6 3l5 5-5 5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    )
}

export function SettingsPage({
    menu = SETTINGS_MENU
}: {
    menu?: SettingsMenuItem[]
}) {
    const { setTitle, resetHeader } = useHeader()
    const { mutate: logout, isPending } = useLogoutAccount()
    // 관리자 메뉴는 /admin/me 가 200일 때만. 403(관리자 아님)이나 오류는 조용히 숨긴다
    const { isSuccess: isAdmin } = useAdminMe()
    const visible = menu.filter(item => !item.adminOnly || isAdmin)

    useEffect(() => {
        setTitle('설정')
        return () => resetHeader()
    }, [])

    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            {SETTINGS_SECTIONS.map((section, index) => {
                const items = visible.filter(item => item.section === section)
                // 계정 칸에는 로그아웃이 늘 있다
                if (items.length === 0 && section !== '계정') return null
                return (
                    <section
                        key={section}
                        // id 에 공백('서비스 정보')이 들어가면 aria-labelledby 가 둘로 나뉘어 이름을 못 찾는다
                        aria-labelledby={`settings-section-${index}`}
                        className="border-gray-2 border-b py-8">
                        <h2
                            id={`settings-section-${index}`}
                            className="text-caption-medium text-gray-5 px-20 pt-8 pb-4">
                            {section}
                        </h2>
                        <ul>
                            {items.map(item => (
                                <li key={item.key}>
                                    <Link
                                        to={item.to}
                                        className={`${rowClass} ${item.danger ? 'text-primary-700' : 'text-black'}`}>
                                        <span>{item.label}</span>
                                        <Chevron />
                                    </Link>
                                </li>
                            ))}
                            {section === '계정' && (
                                <li>
                                    <button
                                        type="button"
                                        className={`${rowClass} text-black`}
                                        disabled={isPending}
                                        onClick={() => logout()}>
                                        <span>로그아웃</span>
                                    </button>
                                </li>
                            )}
                        </ul>
                    </section>
                )
            })}
        </div>
    )
}
