import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const logoutAccount = vi.fn()
const markPendingServerLogout = vi.fn()
vi.mock('@/apis/client', () => ({
    client: {},
    markPendingServerLogout: () => markPendingServerLogout()
}))
vi.mock('@/apis/auth', () => ({ logout: () => logoutAccount() }))
vi.mock('@/apis/push', () => ({
    unregisterPushTokenBeforeLogout: () => Promise.resolve()
}))
const clearSession = vi.fn()
vi.mock('@/store', () => ({
    useAuthStore: (sel: (s: { logout: () => void }) => unknown) =>
        sel({ logout: clearSession })
}))

import { useLogoutAccount } from './useLogoutAccount'

function wrapper({ children }: { children: ReactNode }) {
    const qc = new QueryClient()
    return (
        <QueryClientProvider client={qc}>
            <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
    )
}

describe('로그아웃', () => {
    afterEach(() => {
        cleanup()
        localStorage.clear()
        vi.clearAllMocks()
    })

    it('로그아웃하면 받아 둔 초대 코드도 지운다', async () => {
        localStorage.setItem('pendingReferralCode', 'ABC123')
        logoutAccount.mockResolvedValue({})
        const { result } = renderHook(() => useLogoutAccount(), { wrapper })
        result.current.mutate()
        await waitFor(() => expect(clearSession).toHaveBeenCalled())
        expect(localStorage.getItem('pendingReferralCode')).toBeNull()
    })

    it('서버가 받으면 표시 없이 로그아웃한다', async () => {
        logoutAccount.mockResolvedValue({})
        const { result } = renderHook(() => useLogoutAccount(), { wrapper })
        result.current.mutate()
        await waitFor(() => expect(clearSession).toHaveBeenCalled())
        expect(markPendingServerLogout).not.toHaveBeenCalled()
    })

    it('망 오류가 계속돼도 이 기기에서는 로그아웃하고 표시를 남긴다(ST-10)', async () => {
        localStorage.setItem('pendingReferralCode', 'ABC123')
        const networkError = Object.assign(new Error('Network Error'), {
            isAxiosError: true,
            code: 'ERR_NETWORK'
        })
        logoutAccount.mockRejectedValue(networkError)
        const alert = vi.spyOn(window, 'alert').mockImplementation(() => {})
        const { result } = renderHook(() => useLogoutAccount(), { wrapper })
        result.current.mutate()
        await waitFor(() => expect(clearSession).toHaveBeenCalled(), {
            timeout: 5000
        })
        // 처음 1번 + 망 오류 재시도 2번
        expect(logoutAccount).toHaveBeenCalledTimes(3)
        expect(markPendingServerLogout).toHaveBeenCalled()
        expect(localStorage.getItem('pendingReferralCode')).toBeNull()
        expect(alert).not.toHaveBeenCalled()
    })

    it('서버 오류(5xx)는 다시 보내지 않고 이 기기에서 로그아웃한다', async () => {
        logoutAccount.mockRejectedValue(
            Object.assign(new Error('500'), {
                isAxiosError: true,
                response: { status: 500 }
            })
        )
        const { result } = renderHook(() => useLogoutAccount(), { wrapper })
        result.current.mutate()
        await waitFor(() => expect(clearSession).toHaveBeenCalled())
        expect(logoutAccount).toHaveBeenCalledTimes(1)
        expect(markPendingServerLogout).toHaveBeenCalled()
    })
})
