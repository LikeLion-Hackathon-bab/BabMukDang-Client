// B-04: 홈 위 띠에서 진행 중인 대기실로 바로 돌아간다.
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
    data: {} as Record<string, unknown>,
    entered: true,
    enter: vi.fn()
}))

vi.mock('@/apis/client', () => ({
    client: {
        get: (url: string) => {
            const key = Object.keys(h.data).find(k => url.endsWith(k))
            return Promise.resolve({
                data: { data: key ? h.data[key] : [] }
            })
        }
    }
}))
vi.mock('@/components/features/notification/useOpenNotification', () => ({
    FINISHED_ROOM_NOTICE: '이미 끝난 대기실이에요.',
    enterWaitingRoomResult: (kind: string, id: string) => {
        h.enter(kind, id)
        return Promise.resolve(
            h.entered ? { entered: true } : { entered: false, status: 409 }
        )
    }
}))

import { ActiveRoomBar } from './ActiveRoomBar'

function Where() {
    const loc = useLocation()
    const notice = (loc.state as { notice?: string } | null)?.notice
    return (
        <p data-testid="where">
            {loc.pathname}
            {loc.search}
            {notice ? `|${notice}` : ''}
        </p>
    )
}

const draw = () =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } }
                })
            }>
            <MemoryRouter initialEntries={['/']}>
                <Routes>
                    <Route
                        path="/"
                        element={<ActiveRoomBar />}
                    />
                    <Route
                        path="*"
                        element={<Where />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('진행 중인 대기실 띠(B-04)', () => {
    beforeEach(() => {
        h.data = {}
        h.entered = true
        h.enter.mockClear()
    })
    afterEach(cleanup)

    it('진행 중인 대기실이 없으면 아무것도 보이지 않는다', async () => {
        const { container } = draw()
        await new Promise(r => setTimeout(r, 20))
        expect(container.querySelector('button')).toBeNull()
    })

    it('하나면 입장 API 를 부르고 그 대기실로 간다', async () => {
        h.data = { '/meetings/rooms': [{ id: 11, location: '성수동' }] }
        draw()
        const bar = await screen.findByRole('button', {
            name: /성수동 약속 정하는 중\. 대기실로 돌아가기/
        })
        fireEvent.click(bar)
        await waitFor(() =>
            expect(screen.getByTestId('where').textContent).toBe(
                '/announcement/waiting/11'
            )
        )
        expect(h.enter).toHaveBeenCalledWith('announcement', '11')
    })

    it('그룹 초대 대기실은 g 를 붙인 방으로 들어간다', async () => {
        h.data = { '/invitations/groups/rooms': [7] }
        draw()
        fireEvent.click(await screen.findByRole('button'))
        await waitFor(() =>
            expect(screen.getByTestId('where').textContent).toBe(
                '/invitation/waiting/g7'
            )
        )
    })

    it('이미 끝난 대기실이면 내 밥약으로 보내고 이유를 알린다', async () => {
        h.data = { '/invitations/accepted': [3] }
        h.entered = false
        draw()
        fireEvent.click(await screen.findByRole('button'))
        await waitFor(() =>
            expect(screen.getByTestId('where').textContent).toBe(
                '/meeting|이미 끝난 대기실이에요.'
            )
        )
    })

    it('여럿이면 개수를 보이고 알림함에서 고르게 한다', async () => {
        h.data = {
            '/invitations/accepted': [3],
            '/meetings/rooms': [{ id: 11, location: '성수동' }]
        }
        draw()
        const bar = await screen.findByRole('button', {
            name: /대기실 2곳에서 약속 정하는 중\. 알림함에서 대기실 고르기/
        })
        // 좁은 화면에서도 개수가 잘리지 않게 두 줄까지 보인다
        const label = screen.getByText('대기실 2곳에서 약속 정하는 중')
        expect(label.className).toContain('line-clamp-2')
        expect(label.className).not.toContain('truncate')
        fireEvent.click(bar)
        await waitFor(() =>
            expect(screen.getByTestId('where').textContent).toBe(
                '/noti?rooms=1'
            )
        )
        expect(h.enter).not.toHaveBeenCalled()
    })
})
