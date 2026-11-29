import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const logoutAll = vi.fn()
vi.mock('@/apis/auth', () => ({ logoutAll: () => logoutAll() }))

import { useAuthStore } from '@/store'
import {
    LOGOUT_ALL_DONE_NOTICE,
    logoutAllErrorMessage,
    useLogoutAllDevices
} from './useLogoutAllDevices'

function Button() {
    const m = useLogoutAllDevices()
    return (
        <button
            type="button"
            onClick={() => m.mutate()}>
            go
        </button>
    )
}
function Login() {
    const state = useLocation().state as { notice?: string } | null
    return <p>login:{state?.notice}</p>
}

describe('모든 기기 로그아웃 훅', () => {
    afterEach(() => {
        cleanup()
        logoutAll.mockReset()
        localStorage.clear()
    })

    it('성공하면 토큰·캐시·푸시 기억값을 지우고 로그인 화면에 안내를 넘긴다', async () => {
        logoutAll.mockResolvedValue({ code: 'SUCCESS' })
        useAuthStore.getState().setTokens({ accessToken: 'a.b.c' })
        localStorage.setItem('bmd-push-token', 'fcm-1')
        localStorage.setItem('pendingReferralCode', 'ABC123')
        const qc = new QueryClient()
        qc.setQueryData(['me'], { name: '김민준' })
        render(
            <QueryClientProvider client={qc}>
                <MemoryRouter initialEntries={['/settings']}>
                    <Routes>
                        <Route
                            path="/settings"
                            element={<Button />}
                        />
                        <Route
                            path="/login"
                            element={<Login />}
                        />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
        screen.getByRole('button', { name: 'go' }).click()
        await waitFor(() =>
            expect(
                screen.getByText('login:' + LOGOUT_ALL_DONE_NOTICE)
            ).toBeTruthy()
        )
        expect(useAuthStore.getState().accessToken).toBeNull()
        expect(localStorage.getItem('bmd-push-token')).toBeNull()
        expect(localStorage.getItem('pendingReferralCode')).toBeNull()
        expect(qc.getQueryData(['me'])).toBeUndefined()
    })

    it('실패 문구: 시연 계정과 그 밖', () => {
        const err = (code?: string) => ({
            isAxiosError: true,
            response: { status: 400, data: { code } }
        })
        expect(logoutAllErrorMessage(err('REQUEST_016'))).toBe(
            '시연 계정은 이 기기에서만 로그아웃할 수 있어요.'
        )
        expect(logoutAllErrorMessage(err('X'))).toBe(
            '로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
        expect(logoutAllErrorMessage(new Error('network'))).toBe(
            '로그아웃하지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
    })
})
