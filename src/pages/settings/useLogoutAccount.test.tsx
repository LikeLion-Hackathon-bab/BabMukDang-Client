import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const logoutAccount = vi.fn()
vi.mock('@/apis/client', () => ({ client: {} }))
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

    it('로그아웃이 실패하면 초대 코드를 남긴다', async () => {
        localStorage.setItem('pendingReferralCode', 'ABC123')
        logoutAccount.mockRejectedValue(new Error('500'))
        vi.spyOn(window, 'alert').mockImplementation(() => {})
        const { result } = renderHook(() => useLogoutAccount(), { wrapper })
        result.current.mutate()
        await waitFor(() => expect(window.alert).toHaveBeenCalled())
        expect(localStorage.getItem('pendingReferralCode')).toBe('ABC123')
    })
})
