// 푸시 알림을 눌러 온 이동을 앱이 받는 쪽(C-GP4). 서비스 워커 쪽은 src/lib/firebaseSwTemplate.test.ts.
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

const post = vi.fn()
vi.mock('@/apis/client', () => ({
    client: { post: (...a: unknown[]) => post(...a) }
}))
vi.mock('@/apis/notification', () => ({
    markNotificationRead: vi.fn(async () => undefined),
    markAllNotificationsRead: vi.fn(async () => undefined)
}))

import { useAuthStore } from '@/store'
import { PUSH_OPEN_MESSAGE } from '@/lib/pushOpen'
import { usePushNotificationOpen } from './usePushNotificationOpen'
import { FINISHED_ROOM_NOTICE } from './useOpenNotification'

const httpError = (status: number) =>
    new AxiosError('x', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {}
    })

// 서비스 워커 컨테이너 흉내: message 를 받고 startMessages 를 부르는지 본다
const container = Object.assign(new EventTarget(), {
    startMessages: vi.fn()
})
const sendFromSw = (data: unknown) =>
    act(() => {
        container.dispatchEvent(new MessageEvent('message', { data }))
    })

function Where() {
    usePushNotificationOpen()
    const location = useLocation()
    return (
        <p data-testid="where">
            {location.pathname + location.search}|
            {(location.state as { notice?: string } | null)?.notice}
        </p>
    )
}

const renderAt = (entry = '/') =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={[entry]}>
                <Routes>
                    <Route
                        path="*"
                        element={<Where />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
const where = () => screen.getByTestId('where').textContent

describe('푸시 알림 열기 — 앱 쪽(C-GP4)', () => {
    beforeEach(() => {
        Object.defineProperty(navigator, 'serviceWorker', {
            value: container,
            configurable: true
        })
        useAuthStore.setState({ accessToken: 'token' })
    })
    afterEach(() => {
        cleanup()
        post.mockReset()
        container.startMessages.mockClear()
        useAuthStore.setState({ accessToken: null })
    })

    it('열린 창이 메시지를 받으면 그 화면으로 이동(새 창 X)', async () => {
        renderAt('/')
        expect(container.startMessages).toHaveBeenCalled()
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '/post/3?comment=4' })
        await waitFor(() => expect(where()).toBe('/post/3?comment=4|'))
        expect(post).not.toHaveBeenCalled()
    })

    it('대기실이면 입장 API 를 먼저 부르고 연다(G-3)', async () => {
        post.mockResolvedValue({})
        renderAt('/profile')
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '/announcement/waiting/21' })
        await waitFor(() => expect(where()).toBe('/announcement/waiting/21|'))
        expect(post).toHaveBeenCalledTimes(1)
        expect(String(post.mock.calls[0][0])).toMatch(/21/)
    })

    it('끝난 대기실(409)이면 알림함과 같이 내 밥약 + 안내', async () => {
        post.mockRejectedValue(httpError(409))
        renderAt('/')
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '/invitation/waiting/g12' })
        await waitFor(() =>
            expect(where()).toBe(`/meeting|${FINISHED_ROOM_NOTICE}`)
        )
    })

    it('입장 API 가 다른 이유(500)로 실패하면 예전처럼 주소로 연다', async () => {
        post.mockRejectedValue(httpError(500))
        renderAt('/')
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '/announcement/waiting/21' })
        await waitFor(() => expect(where()).toBe('/announcement/waiting/21|'))
    })

    it('바깥 주소·다른 종류 메시지는 무시', async () => {
        renderAt('/noti')
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: 'https://evil.test/x' })
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '//evil.test/x' })
        sendFromSw({ type: 'other', url: '/coupon' })
        sendFromSw('/coupon')
        await new Promise(r => setTimeout(r, 30))
        expect(where()).toBe('/noti|')
    })

    it('새 창 /noti?pushOpen= 은 입장 API 부터, 쿼리는 지운다', async () => {
        post.mockResolvedValue({})
        renderAt('/noti?pushOpen=%2Fannouncement%2Fwaiting%2F21')
        await waitFor(() => expect(where()).toBe('/announcement/waiting/21|'))
        expect(post).toHaveBeenCalledTimes(1)
    })

    it('pushOpen 에 바깥 주소가 오면 쿼리만 지우고 머문다', async () => {
        renderAt('/noti?pushOpen=https%3A%2F%2Fevil.test%2F')
        await waitFor(() => expect(where()).toBe('/noti|'))
        expect(post).not.toHaveBeenCalled()
    })

    it('로그인 전(세션 복원 중)에는 기다렸다가 토큰이 생기면 연다', async () => {
        useAuthStore.setState({ accessToken: null })
        post.mockResolvedValue({})
        renderAt('/noti?pushOpen=%2Fannouncement%2Fwaiting%2F21')
        sendFromSw({ type: PUSH_OPEN_MESSAGE, url: '/coupon' })
        await new Promise(r => setTimeout(r, 30))
        // 로그인 화면으로 갈 때 맡겨 둘 수 있게 쿼리를 남긴다
        expect(where()).toBe('/noti?pushOpen=%2Fannouncement%2Fwaiting%2F21|')
        expect(post).not.toHaveBeenCalled()
        act(() => useAuthStore.setState({ accessToken: 'token' }))
        await waitFor(() =>
            expect(['/coupon|', '/announcement/waiting/21|']).toContain(where())
        )
        await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    })
})
