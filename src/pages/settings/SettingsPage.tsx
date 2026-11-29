import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { BaseModal } from '@/components'
import { useHeader } from '@/hooks'
import { LogoutAllDialog } from './LogoutAllDialog'
import { SETTINGS_MENU, SETTINGS_SECTIONS, type SettingsMenuItem } from './menu'
import { useLogoutAccount } from './useLogoutAccount'
import {
    logoutAllErrorMessage,
    useLogoutAllDevices
} from './useLogoutAllDevices'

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
    const logoutAll = useLogoutAllDevices()
    const [confirmAll, setConfirmAll] = useState(false)

    useEffect(() => {
        setTitle('설정')
        return () => resetHeader()
    }, [])

    return (
        <div className="w-app -ml-20 flex flex-col bg-white pb-40">
            {SETTINGS_SECTIONS.map(section => {
                const items = menu.filter(item => item.section === section)
                // 계정 칸에는 로그아웃이 늘 있다
                if (items.length === 0 && section !== '계정') return null
                return (
                    <section
                        key={section}
                        aria-labelledby={`settings-${section}`}
                        className="border-gray-2 border-b py-8">
                        <h2
                            id={`settings-${section}`}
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
                />
            </BaseModal>
        </div>
    )
}
