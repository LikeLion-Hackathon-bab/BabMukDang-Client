import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'
import { useState, type ReactNode } from 'react'

const logout = vi.fn()
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))
vi.mock('./useLogoutAccount', () => ({
    useLogoutAccount: () => ({ mutate: logout, isPending: false })
}))
const getAdminMe = vi.fn()
vi.mock('@/apis/admin', () => ({ getAdminMe: () => getAdminMe() }))

import { SettingsPage } from './SettingsPage'
import { SETTINGS_MENU } from './menu'

function Providers({ children }: { children: ReactNode }) {
    const [cache] = useState(
        () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    return (
        <QueryClientProvider client={cache}>
            <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
    )
}

const forbidden = () =>
    new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 403,
        data: { code: 'ADMIN_ONLY', message: '' }
    } as AxiosResponse)

describe('설정 화면 틀', () => {
    afterEach(() => {
        cleanup()
        logout.mockReset()
        getAdminMe.mockReset()
    })

    it('항목이 없어도 계정 칸에 로그아웃이 있다', () => {
        render(
            <Providers>
                <SettingsPage menu={[]} />
            </Providers>
        )
        expect(screen.getByRole('heading', { name: '계정' })).toBeTruthy()
        expect(screen.queryByRole('heading', { name: '알림' })).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '로그아웃' }))
        expect(logout).toHaveBeenCalledTimes(1)
    })

    it('menu 배열의 항목을 칸별로 링크로 보인다', () => {
        render(
            <Providers>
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
            </Providers>
        )
        const noti = screen.getByRole('link', { name: '알림 설정' })
        expect(noti.getAttribute('href')).toBe('/settings/notifications')
        const withdraw = screen.getByRole('link', { name: '회원 탈퇴' })
        expect(withdraw.getAttribute('href')).toBe('/settings/withdraw')
        expect(withdraw.className).toContain('text-primary-700')
    })

    it('관리자가 아니면(403) 관리자 메뉴를 숨기고 오류도 보이지 않는다', async () => {
        getAdminMe.mockRejectedValue(forbidden())
        render(
            <Providers>
                <SettingsPage />
            </Providers>
        )
        await waitFor(() => expect(getAdminMe).toHaveBeenCalledTimes(1))
        expect(screen.getByRole('link', { name: '차단한 회원' })).toBeTruthy()
        expect(screen.getByRole('link', { name: '내 신고 내역' })).toBeTruthy()
        expect(screen.queryByRole('link', { name: '신고 관리' })).toBeNull()
        expect(screen.queryByRole('heading', { name: '관리자' })).toBeNull()
        expect(screen.queryByRole('alert')).toBeNull()
    })

    it('관리자면 관리자 칸에 신고 관리 링크를 보인다', async () => {
        getAdminMe.mockResolvedValue({ code: 200, message: '', data: 1 })
        render(
            <Providers>
                <SettingsPage menu={SETTINGS_MENU} />
            </Providers>
        )
        const link = await screen.findByRole('link', { name: '신고 관리' })
        expect(link.getAttribute('href')).toBe('/admin/reports')
        expect(screen.getByRole('heading', { name: '관리자' })).toBeTruthy()
    })
})
