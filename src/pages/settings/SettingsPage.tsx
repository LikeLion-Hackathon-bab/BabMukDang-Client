import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { BaseModal } from '@/components'
import { useHeader } from '@/hooks'
import { LogoutAllDialog } from './LogoutAllDialog'
import { SETTINGS_MENU, SETTINGS_SECTIONS, type SettingsMenuItem } from './menu'
import { useLogoutAccount } from './useLogoutAccount'
import {
    isDemoLogoutAllRefused,
    logoutAllErrorMessage,
    useLogoutAllDevices
} from './useLogoutAllDevices'
import { useAdminMe } from '@/query/adminQuery'

const rowClass =
    'flex min-h-52 w-full items-center justify-between px-16 text-left text-body1-medium'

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
    const logoutAll = useLogoutAllDevices()
    const [confirmAll, setConfirmAll] = useState(false)
    // 보내는 중에 창을 닫았다가 실패하면 안내를 볼 곳이 없다. 실패하면 창을 다시 연다
    useEffect(() => {
        if (logoutAll.isError) setConfirmAll(true)
    }, [logoutAll.isError])
    // 관리자 메뉴는 /admin/me 가 200일 때만. 403(관리자 아님)이나 오류는 조용히 숨긴다
    const { isSuccess: isAdmin } = useAdminMe()
    const visible = menu.filter(item => !item.adminOnly || isAdmin)

    useEffect(() => {
        setTitle('설정')
        return () => resetHeader()
    }, [])

    return (
        // 회색 바탕 위 구역별 흰 카드(iOS inset grouped, 내 밥그릇 카드 묶음과 같은 모양, DS-27 DM5-15)
        <div className="flex flex-col gap-16 pt-12 pb-24">
            {SETTINGS_SECTIONS.map((section, index) => {
                const items = visible.filter(item => item.section === section)
                // 계정 칸에는 로그아웃이 늘 있다
                if (items.length === 0 && section !== '계정') return null
                return (
                    <section
                        key={section}
                        // id 에 공백('서비스 정보')이 들어가면 aria-labelledby 가 둘로 나뉘어 이름을 못 찾는다
                        aria-labelledby={`settings-section-${index}`}
                        className="flex flex-col gap-6">
                        <h2
                            id={`settings-section-${index}`}
                            className="text-caption-medium text-gray-6 px-4">
                            {section}
                        </h2>
                        <ul className="rounded-12 divide-gray-2 flex flex-col divide-y bg-white">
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
                            {section === '계정' && (
                                <li>
                                    {/* 휴대폰을 잃어버렸을 때 등. 누르면 확인 창을 먼저 띄운다 */}
                                    <button
                                        type="button"
                                        aria-haspopup="dialog"
                                        className={`${rowClass} text-black`}
                                        disabled={
                                            isPending || logoutAll.isPending
                                        }
                                        onClick={() => {
                                            logoutAll.reset()
                                            setConfirmAll(true)
                                        }}>
                                        <span>모든 기기에서 로그아웃</span>
                                    </button>
                                </li>
                            )}
                        </ul>
                    </section>
                )
            })}
            <BaseModal
                open={confirmAll}
                id="logout-all-modal"
                onClose={() => setConfirmAll(false)}>
                <LogoutAllDialog
                    pending={logoutAll.isPending}
                    error={
                        logoutAll.isError
                            ? logoutAllErrorMessage(logoutAll.error)
                            : null
                    }
                    onConfirm={() => logoutAll.mutate()}
                    onLogoutThisDevice={
                        logoutAll.isError &&
                        isDemoLogoutAllRefused(logoutAll.error)
                            ? () => logout()
                            : undefined
                    }
                />
            </BaseModal>
        </div>
    )
}
