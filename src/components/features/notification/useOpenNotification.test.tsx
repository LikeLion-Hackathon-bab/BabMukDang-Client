import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'

const post = vi.fn()
vi.mock('@/apis/client', () => ({
    client: { post: (...a: unknown[]) => post(...a) }
}))
const markRead = vi.fn<(id: number) => Promise<unknown>>(async () => undefined)
vi.mock('@/apis/notification', () => ({
    markNotificationRead: (id: number) => markRead(id)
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

const renderHook = (qc = new QueryClient()) =>
    render(
        <QueryClientProvider client={qc}>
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

describe('알림을 누르면 읽음 응답을 기다리지 않고 바로 연다(FL-03)', () => {
    afterEach(() => {
        cleanup()
        post.mockReset()
        markRead.mockReset().mockImplementation(async () => undefined)
    })

    const unread = { ...noti, id: 5, url: '/post/1', read: false }

    it('읽음 요청이 멈춰도 바로 이동하고 목록은 읽음으로 보인다', async () => {
        markRead.mockImplementation(() => new Promise(() => {}))
        const qc = new QueryClient()
        qc.setQueryData(['notifications', 'ALARM'], [unread])
        qc.setQueryData(['notifications', 'unread-count'], 1)
        renderHook(qc)
        act(() => open.mutate(unread as never))
        await waitFor(() => expect(screen.getByText('/post/1|')).toBeTruthy())
        expect(markRead).toHaveBeenCalledWith(5)
        expect(
            qc.getQueryData<{ read: boolean }[]>([
                'notifications',
                'ALARM'
            ])?.[0].read
        ).toBe(true)
        expect(qc.getQueryData(['notifications', 'unread-count'])).toBe(0)
    })

    it('읽음 요청이 실패하면 조용히 안 읽음으로 되돌린다', async () => {
        let fail: (e: Error) => void = () => {}
        markRead.mockImplementation(
            () => new Promise((_, reject) => (fail = reject))
        )
        const qc = new QueryClient()
        qc.setQueryData(['notifications', 'ALARM'], [unread])
        qc.setQueryData(['notifications', 'unread-count'], 1)
        renderHook(qc)
        act(() => open.mutate(unread as never))
        await waitFor(() => expect(screen.getByText('/post/1|')).toBeTruthy())
        await act(async () => fail(new Error('500')))
        await waitFor(() =>
            expect(
                qc.getQueryData<{ read: boolean }[]>([
                    'notifications',
                    'ALARM'
                ])?.[0].read
            ).toBe(false)
        )
        expect(qc.getQueryData(['notifications', 'unread-count'])).toBe(1)
        // 이동은 그대로, 오류 문구도 없다
        expect(screen.queryByText('오류')).toBeNull()
    })
})
