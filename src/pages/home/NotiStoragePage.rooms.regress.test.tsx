// B-04: 홈 띠에서 여러 대기실을 고르러 알림함에 오면 진행 중인 대기실이 먼저 보인다.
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
    // 두 대기실 모두 알림 카드가 이미 가리키는 상태
    getNotifications: () =>
        Promise.resolve([
            { id: 1, url: '/announcement/waiting/11' },
            { id: 2, url: '/invitation/waiting/3' }
        ])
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

const draw = (path: string) =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } }
                })
            }>
            <MemoryRouter initialEntries={[path]}>
                <NotiStoragePage />
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('알림함의 진행 중인 대기실(B-04)', () => {
    afterEach(cleanup)

    it('홈 띠에서 오면(?rooms=1) 알림과 겹쳐도 모든 대기실을 알림보다 먼저 보인다', async () => {
        draw('/noti?rooms=1')
        const heading = await screen.findByRole('heading', {
            name: '진행 중인 대기실'
        })
        expect(
            await screen.findByRole('button', {
                name: '성수동 공고 대기실 입장'
            })
        ).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '초대 대기실 입장' })
        ).toBeTruthy()
        const feed = await screen.findByTestId('feed')
        expect(
            heading.compareDocumentPosition(feed) &
                Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy()
    })

    it('그냥 열면 알림 카드가 가리키는 대기실은 따로 보이지 않는다', async () => {
        draw('/noti')
        await screen.findByTestId('feed')
        await new Promise(r => setTimeout(r, 20))
        expect(
            screen.queryByRole('heading', { name: '진행 중인 대기실' })
        ).toBeNull()
    })
})
