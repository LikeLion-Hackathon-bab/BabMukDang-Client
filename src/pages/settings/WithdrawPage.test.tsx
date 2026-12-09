import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

import { rememberResumePath, takeResumePath } from '@/lib/resumeAfterLogin'

const api = vi.hoisted(() => ({
    getWithdrawalPreview: vi.fn(),
    withdraw: vi.fn()
}))
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/withdrawal', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/withdrawal')
    return { ...actual, ...api }
})
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() })
}))
const clearSession = vi.fn()
vi.mock('@/store', () => ({
    useAuthStore: (sel: (s: { logout: () => void }) => unknown) =>
        sel({ logout: clearSession })
}))

import { WithdrawPage, WITHDRAWN_NOTICE, withdrawalScope } from './WithdrawPage'

const preview = {
    reauthRequired: false,
    demoAccount: false,
    articles: 3,
    openPosts: 1,
    joinedRooms: 0,
    upcomingMeetings: 2,
    unusedCoupons: 0,
    friends: 4
}

function LoginProbe() {
    const location = useLocation()
    return <p>로그인 화면:{(location.state as { notice?: string })?.notice}</p>
}

function renderPage() {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    return render(
        <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={['/settings/withdraw']}>
                <Routes>
                    <Route
                        path="/settings/withdraw"
                        element={<WithdrawPage />}
                    />
                    <Route
                        path="/settings"
                        element={<p>설정 화면</p>}
                    />
                    <Route
                        path="/login"
                        element={<LoginProbe />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

function apiError(status: number, code: string) {
    const headers = new AxiosHeaders()
    return new AxiosError('x', String(status), { headers }, null, {
        status,
        statusText: '',
        headers: {},
        config: { headers },
        data: { code }
    })
}

describe('회원 탈퇴 화면(E2E-26)', () => {
    beforeEach(() => {
        api.getWithdrawalPreview.mockResolvedValue({ data: preview })
        api.withdraw.mockResolvedValue(undefined)
    })
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
        sessionStorage.clear()
        localStorage.clear()
    })

    it('지워지는 것과 남는 것을 나눠 보여 주고, 숫자가 있으면 숫자를 붙인다', () => {
        const { gone, kept } = withdrawalScope(preview)
        expect(gone.some(l => l.includes('식사 인증 글 3개'))).toBe(true)
        expect(gone.some(l => l.includes('친구 4명'))).toBe(true)
        expect(gone.some(l => l.includes('쿠폰 '))).toBe(false)
        expect(kept.some(l => l.includes('확정된 밥약 2개'))).toBe(true)
        expect(gone.some(l => l.includes('확정된 밥약'))).toBe(false)
    })

    // A-09: 숫자가 모두 0인 회원에게는 세 줄만 보여 무엇이 지워지는지 알 수 없었다
    it('숫자가 모두 0이어도 지워지는 범위와 남는 기록을 알린다', () => {
        const { gone, kept } = withdrawalScope({
            ...preview,
            articles: 0,
            upcomingMeetings: 0,
            friends: 0
        })
        expect(gone.join(' ')).toContain('식사 인증 글')
        expect(gone.join(' ')).toContain('받은 알림')
        expect(gone.join(' ')).toContain('보낸 초대')
        expect(gone.join(' ')).toContain('한마디')
        expect(gone.join(' ')).toContain('쿠폰')
        expect(kept.join(' ')).toContain('지난 밥약')
        expect(kept.join(' ')).toContain('약관 동의 기록')
        expect(kept.some(l => l.includes('확정된 밥약'))).toBe(false)
    })

    it('화면에 지워지는 것과 남는 것 두 묶음을 그린다', async () => {
        renderPage()
        expect(
            await screen.findByRole('heading', { name: '지워지거나 끝나는 것' })
        ).toBeTruthy()
        expect(screen.getByRole('heading', { name: '남는 것' })).toBeTruthy()
    })

    it('확인 체크 전에는 탈퇴 버튼이 막혀 있고, 취소하면 설정으로 돌아가며 아무 요청도 없다', async () => {
        renderPage()
        const button = await screen.findByRole('button', { name: '탈퇴하기' })
        expect((button as HTMLButtonElement).disabled).toBe(true)
        fireEvent.click(
            screen.getByRole('button', { name: '탈퇴하지 않을래요' })
        )
        expect(await screen.findByText('설정 화면')).toBeTruthy()
        expect(api.withdraw).not.toHaveBeenCalled()
    })

    it('이유와 확인을 고르고 탈퇴하면 세션을 지우고 로그인 화면에 안내를 띄운다', async () => {
        localStorage.setItem('pendingReferralCode', 'ABC123')
        localStorage.setItem('bmd-push-token', 'tok-1')
        renderPage()
        fireEvent.click(await screen.findByLabelText('잘 안 쓰게 돼요'))
        fireEvent.click(screen.getByRole('checkbox'))
        fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
        expect(
            await screen.findByText(`로그인 화면:${WITHDRAWN_NOTICE}`)
        ).toBeTruthy()
        expect(api.withdraw).toHaveBeenCalledWith('NOT_USED')
        expect(clearSession).toHaveBeenCalled()
        expect(localStorage.getItem('pendingReferralCode')).toBeNull()
        expect(localStorage.getItem('bmd-push-token')).toBeNull()
    })

    it('재인증이 필요하면 카카오 다시 로그인을 보이고 돌아올 화면을 맡긴다', async () => {
        api.getWithdrawalPreview.mockResolvedValue({
            data: { ...preview, reauthRequired: true }
        })
        renderPage()
        const link = await screen.findByRole('link', {
            name: '카카오로 다시 로그인'
        })
        expect(link.getAttribute('href')).toContain(
            '/oauth2/authorization/kakao'
        )
        expect(screen.queryByRole('button', { name: '탈퇴하기' })).toBeNull()
        link.addEventListener('click', e => e.preventDefault())
        fireEvent.click(link)
        expect(takeResumePath()).toBe('/settings/withdraw')
    })

    it('서버가 재인증을 요구하면 다시 로그인 안내로 바뀐다', async () => {
        api.withdraw.mockRejectedValue(apiError(403, 'REAUTH_REQUIRED'))
        localStorage.setItem('pendingReferralCode', 'ABC123')
        localStorage.setItem('bmd-push-token', 'tok-1')
        renderPage()
        fireEvent.click(await screen.findByRole('checkbox'))
        fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
        expect(
            await screen.findByRole('link', { name: '카카오로 다시 로그인' })
        ).toBeTruthy()
        expect(screen.getByRole('alert').textContent).toContain('다시 로그인')
        expect(clearSession).not.toHaveBeenCalled()
        // 아직 탈퇴하지 않았으니 이 기기의 값은 그대로 둔다
        expect(localStorage.getItem('pendingReferralCode')).toBe('ABC123')
        expect(localStorage.getItem('bmd-push-token')).toBe('tok-1')
    })

    it('응답을 놓쳐 다시 눌렀는데 이미 탈퇴됐으면 탈퇴한 것으로 본다', async () => {
        api.withdraw.mockRejectedValue(apiError(401, 'MEMBER_WITHDRAWN'))
        renderPage()
        fireEvent.click(await screen.findByRole('checkbox'))
        fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
        await waitFor(() => expect(clearSession).toHaveBeenCalled())
    })

    it('네트워크 오류면 아직 탈퇴되지 않았다고 알린다', async () => {
        api.withdraw.mockRejectedValue(new AxiosError('Network Error'))
        renderPage()
        fireEvent.click(await screen.findByRole('checkbox'))
        fireEvent.click(screen.getByRole('button', { name: '탈퇴하기' }))
        expect((await screen.findByRole('alert')).textContent).toContain(
            '아직 탈퇴되지 않았어요'
        )
    })

    it('시연 계정은 탈퇴 버튼이 없다', async () => {
        api.getWithdrawalPreview.mockResolvedValue({
            data: { ...preview, demoAccount: true }
        })
        renderPage()
        expect(await screen.findByText(/시연 계정은/)).toBeTruthy()
        expect(screen.queryByRole('button', { name: '탈퇴하기' })).toBeNull()
    })
})

describe('다시 로그인 뒤 돌아갈 화면', () => {
    afterEach(() => sessionStorage.clear())
    it('한 번만 꺼내고, 15분이 지나거나 바깥 주소면 버린다', () => {
        rememberResumePath('/settings/withdraw', 1000)
        expect(takeResumePath(2000)).toBe('/settings/withdraw')
        expect(takeResumePath(2000)).toBeNull()
        rememberResumePath('/settings/withdraw', 0)
        expect(takeResumePath(15 * 60 * 1000 + 1)).toBeNull()
        rememberResumePath('//evil.example', 0)
        expect(takeResumePath(10)).toBeNull()
    })
})
