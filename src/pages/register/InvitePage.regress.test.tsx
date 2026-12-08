// A-08: 초대 링크를 열면 곧바로 로그인 화면으로 넘어가 누가 왜 초대했는지 알 수 없었다.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

const api = vi.hoisted(() => ({ getReferralPreview: vi.fn() }))
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/referral', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/referral')
    return { ...actual, ...api }
})
vi.mock('../../../public/app_logo.svg?react', () => ({ default: () => null }))
vi.mock('@/assets/images/SplashImg.webp', () => ({ default: 'splash.webp' }))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
const auth = vi.hoisted(() => ({ token: null as string | null }))
vi.mock('@/store', () => ({
    useAuthStore: Object.assign(
        (select: (s: { accessToken: string | null }) => unknown) =>
            select({ accessToken: auth.token }),
        {
            getState: () => ({ accessToken: auth.token, logout: () => {} })
        }
    )
}))

import { InvitePage } from './InvitePage'

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
    localStorage.clear()
    auth.token = null
})

const renderAt = (search: string) =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } }
                })
            }>
            <MemoryRouter initialEntries={[`/invite${search}`]}>
                <Routes>
                    <Route
                        path="/invite"
                        element={<InvitePage />}
                    />
                    <Route
                        path="/profile"
                        element={<p>내 밥그릇</p>}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('초대 링크 도착 화면', () => {
    it('로그인 전이면 초대한 사람을 보여 주고 코드를 보관하며 카카오 시작 버튼을 둔다', async () => {
        api.getReferralPreview.mockResolvedValue({
            data: { inviterName: '김서윤', status: 'VALID' }
        })
        renderAt('?code=abcd2345ef')
        expect(
            await screen.findByRole('heading', {
                name: '김서윤님이 밥먹댕에 초대했어요'
            })
        ).toBeTruthy()
        expect(api.getReferralPreview).toHaveBeenCalledWith('ABCD2345EF')
        expect(localStorage.getItem('pendingReferralCode')).toBe('ABCD2345EF')
        expect(screen.getByText('카카오톡으로 시작하기')).toBeTruthy()
    })

    it('분홍 배경이 하단 탭 영역까지 이어진다', async () => {
        api.getReferralPreview.mockResolvedValue({
            data: { inviterName: '김서윤', status: 'VALID' }
        })
        const { container } = renderAt('?code=abcd2345ef')
        await screen.findByRole('heading', {
            name: '김서윤님이 밥먹댕에 초대했어요'
        })
        const root = container.firstElementChild as HTMLElement
        expect(root.className).toContain(
            'min-h-[calc(100%+var(--bottom-nav-height,5.625rem))]'
        )
        expect(root.className).toContain(
            '-mb-[var(--bottom-nav-height,5.625rem)]'
        )
        expect(root.className).not.toContain('min-h-full')
        expect(root.className).toContain(
            'pb-[calc(var(--bottom-nav-height,5.625rem)+2.5rem)]'
        )
    })

    it('없는 코드는 안내만 하고 보관하지 않는다', async () => {
        localStorage.setItem('pendingReferralCode', 'OLD1234567')
        api.getReferralPreview.mockRejectedValue(
            new AxiosError('nf', '404', undefined, undefined, {
                status: 404,
                data: { code: 'REFERRAL_CODE_NOT_FOUND' },
                statusText: '',
                headers: {},
                config: { headers: new AxiosHeaders() }
            })
        )
        renderAt('?code=NOPE234567')
        expect(
            await screen.findByRole('heading', {
                name: '초대 링크를 찾을 수 없어요'
            })
        ).toBeTruthy()
        expect(localStorage.getItem('pendingReferralCode')).toBeNull()
    })

    it('로그인한 사람은 코드를 보관하고 내 밥그릇으로 간다', async () => {
        auth.token = 'tok'
        renderAt('?code=abcd2345ef')
        expect(await screen.findByText('내 밥그릇')).toBeTruthy()
        expect(localStorage.getItem('pendingReferralCode')).toBe('ABCD2345EF')
        expect(api.getReferralPreview).not.toHaveBeenCalled()
    })
})
