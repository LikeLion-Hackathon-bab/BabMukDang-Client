// C-UX7: 알림은 없고 진행 중인 대기실만 있으면 알림 칸이 말없이 비어 있었다.
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
    data: {
        '/meetings/rooms': [{ id: 11, location: '성수동' }],
        '/invitations/accepted': [3],
        '/invitations/groups/rooms': []
    } as Record<string, unknown>
}))

vi.mock('@/apis/client', () => ({
    client: {
        get: (url: string) => {
            const key = Object.keys(h.data).find(k => url.endsWith(k))
            return Promise.resolve({ data: { data: key ? h.data[key] : [] } })
        },
        post: () => Promise.resolve({ data: {} })
    }
}))
vi.mock('@/apis/notification', () => ({
    // 받은 알림이 하나도 없다
    getNotifications: () => Promise.resolve([])
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        resetHeader: () => {},
        setTitle: () => {},
        showCenterElement: () => {}
    }),
    useBottomNav: () => ({ hideBottomNav: () => {}, resetBottomNav: () => {} })
}))
vi.mock('@/components', () => ({
    TabHeader: () => null,
    FilterList: () => null
}))
vi.mock('@/components/features/home/noti/NotiEmptyState', () => ({
    NotiEmptyState: () => <p>빈 알림</p>
}))
vi.mock('@/components/features/notification', async () => {
    const list = await vi.importActual<Record<string, unknown>>(
        '@/components/features/notification/WaitingRoomList'
    )
    return {
        ...list,
        NotificationFeed: () => <p data-testid="feed">알림 목록</p>,
        LocalNewsFeed: () => null,
        PushOptInCard: () => null
    }
})
vi.mock('@/components/features/notification/useOpenNotification', () => ({
    FINISHED_ROOM_NOTICE: '이미 끝난 대기실이에요.'
}))
vi.mock('@/assets/icons', () => ({ MatchingIcon: () => null }))

import { NotiStoragePage } from './NotiStoragePage'

describe('알림 없이 대기실만 있을 때(C-UX7)', () => {
    afterEach(cleanup)

    it('알림이 없다고 알리고, 대기실은 그대로 보인다', async () => {
        render(
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } }
                    })
                }>
                <MemoryRouter initialEntries={['/noti']}>
                    <NotiStoragePage />
                </MemoryRouter>
            </QueryClientProvider>
        )
        expect(await screen.findByText('아직 받은 알림이 없어요.')).toBeTruthy()
        expect(
            await screen.findByRole('button', {
                name: '성수동 공고 대기실 입장'
            })
        ).toBeTruthy()
        // 전체 빈 화면이나 알림 목록은 그리지 않는다
        expect(screen.queryByText('빈 알림')).toBeNull()
        expect(screen.queryByTestId('feed')).toBeNull()
    })
})
