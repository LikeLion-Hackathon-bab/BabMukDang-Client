import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const logout = vi.fn()
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))
vi.mock('./useLogoutAccount', () => ({
    useLogoutAccount: () => ({ mutate: logout, isPending: false })
}))

import { SettingsPage } from './SettingsPage'

describe('설정 화면 틀', () => {
    afterEach(() => {
        cleanup()
        logout.mockReset()
    })

    it('항목이 없어도 계정 칸에 로그아웃이 있다', () => {
        render(
            <MemoryRouter>
                <SettingsPage menu={[]} />
            </MemoryRouter>
        )
        expect(screen.getByRole('heading', { name: '계정' })).toBeTruthy()
        expect(screen.queryByRole('heading', { name: '알림' })).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '로그아웃' }))
        expect(logout).toHaveBeenCalledTimes(1)
    })

    it('menu 배열의 항목을 칸별로 링크로 보인다', () => {
        render(
            <MemoryRouter>
                <SettingsPage
                    menu={[
                        {
                            key: 'noti',
                            section: '알림',
                            label: '알림 설정',
                            to: '/settings/notifications'
                        },
                        {
                            key: 'withdraw',
                            section: '계정',
                            label: '회원 탈퇴',
                            to: '/settings/withdraw',
                            danger: true
                        }
                    ]}
                />
            </MemoryRouter>
        )
        const noti = screen.getByRole('link', { name: '알림 설정' })
        expect(noti.getAttribute('href')).toBe('/settings/notifications')
        const withdraw = screen.getByRole('link', { name: '회원 탈퇴' })
        expect(withdraw.getAttribute('href')).toBe('/settings/withdraw')
        expect(withdraw.className).toContain('text-primary-700')
    })
})
