import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

const post = vi.fn()
vi.mock('@/apis/client', () => ({
    client: { post: (...a: unknown[]) => post(...a) }
}))
vi.mock('@/apis/notification', () => ({
    markNotificationRead: vi.fn(async () => undefined)
}))

import {
    FINISHED_ROOM_NOTICE,
    useOpenNotification
} from './useOpenNotification'

const noti = {
    id: 1,
    category: 'ALARM',
    type: 'MATCHED',
    title: '모집이 완료됐어요',
    body: '',
    url: '/announcement/waiting/3',
    imageUrl: null,
    period: null,
    read: true,
    createdAt: '2026-11-28T12:00:00'
}

const httpError = (status: number) =>
    new AxiosError('x', String(status), undefined, undefined, {
        status,
        statusText: '',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: {}
    })

let open: ReturnType<typeof useOpenNotification>
function Probe() {
    open = useOpenNotification()
    return open.isError ? <p>오류</p> : null
}
function Where() {
    const location = useLocation()
    return (
        <p>
            {location.pathname}|
            {(location.state as { notice?: string } | null)?.notice}
        </p>
    )
}

const renderHook = () =>
    render(
        <QueryClientProvider client={new QueryClient()}>
            <MemoryRouter initialEntries={['/noti']}>
                <Routes>
                    <Route
                        path="/noti"
                        element={<Probe />}
                    />
                    <Route
                        path="*"
                        element={<Where />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('끝난 대기실 알림 열기(F23)', () => {
    afterEach(() => {
        cleanup()
        post.mockReset()
    })

    it('입장이 409면 오류 대신 내 밥약으로 보내고 이유를 넘긴다', async () => {
        post.mockRejectedValue(httpError(409))
        renderHook()
        act(() => open.mutate(noti as never))
        await waitFor(() =>
            expect(
                screen.getByText(`/meeting|${FINISHED_ROOM_NOTICE}`)
            ).toBeTruthy()
        )
    })

    it('입장이 되면 대기실로 간다', async () => {
        post.mockResolvedValue({})
        renderHook()
        act(() => open.mutate(noti as never))
        await waitFor(() =>
            expect(screen.getByText('/announcement/waiting/3|')).toBeTruthy()
        )
    })

    it('그 밖의 실패(500)는 지금처럼 오류로 남긴다', async () => {
        post.mockRejectedValue(httpError(500))
        renderHook()
        act(() => open.mutate(noti as never))
        await waitFor(() => expect(screen.getByText('오류')).toBeTruthy())
    })
})
