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
// jsdom 에는 popover(:popover-open)가 없어 BaseModal 을 단순한 창으로 바꾼다
vi.mock('@/components', async () => {
    const React = await import('react')
    return {
        BaseModal: ({
            open,
            onClose,
            children
        }: {
            open?: boolean
            onClose?: () => void
            children: React.ReactElement<Record<string, unknown>>
        }) =>
            open
                ? React.createElement(
                      'div',
                      { role: 'dialog', 'aria-labelledby': 't' },
                      React.cloneElement(children, { titleId: 't', onClose })
                  )
                : null
    }
})
const logoutAll = vi.fn()
const logoutAllState = { isError: false, error: null as unknown }
vi.mock('./useLogoutAllDevices', async importOriginal => ({
    ...(await importOriginal<typeof import('./useLogoutAllDevices')>()),
    useLogoutAllDevices: () => ({
        mutate: logoutAll,
        reset: vi.fn(),
        isPending: false,
        ...logoutAllState
    })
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
        logoutAll.mockReset()
        logoutAllState.isError = false
        logoutAllState.error = null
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

    it('모든 기기 로그아웃은 확인 창에서 한 번 더 눌러야 보낸다', () => {
        render(
            <Providers>
                <SettingsPage menu={[]} />
            </Providers>
        )
        fireEvent.click(
            screen.getByRole('button', { name: '모든 기기에서 로그아웃' })
        )
        expect(logoutAll).not.toHaveBeenCalled()
        expect(
            screen.getByRole('dialog', {
                name: '모든 기기에서 로그아웃할까요?'
            })
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '모두 로그아웃' }))
        expect(logoutAll).toHaveBeenCalledTimes(1)
        expect(logout).not.toHaveBeenCalled()
    })

    it('시연 계정이면 확인 창에 이 기기만 된다고 알린다', () => {
        logoutAllState.isError = true
        logoutAllState.error = {
            isAxiosError: true,
            response: { status: 400, data: { code: 'REQUEST_016' } }
        }
        render(
            <Providers>
                <SettingsPage menu={[]} />
            </Providers>
        )
        fireEvent.click(
            screen.getByRole('button', { name: '모든 기기에서 로그아웃' })
        )
        expect(screen.getByRole('alert').textContent).toBe(
            '시연 계정은 이 기기에서만 로그아웃할 수 있어요.'
        )
        // 막다른 길이 되지 않게 이 기기 로그아웃 버튼을 준다
        fireEvent.click(
            screen.getByRole('button', { name: '이 기기에서 로그아웃' })
        )
        expect(logout).toHaveBeenCalledTimes(1)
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
