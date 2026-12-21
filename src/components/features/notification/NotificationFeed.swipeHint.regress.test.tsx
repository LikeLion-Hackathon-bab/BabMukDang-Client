// C-QA14: 알림 삭제는 왼쪽으로 밀어야만 보였고 안내가 없었다. 키보드 초점은 안 보이는 '삭제하기'로 갔다.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/apis/notification', () => ({
    getNotifications: () =>
        Promise.resolve([
            {
                id: 7,
                type: 'COMMENT',
                title: '새 댓글',
                body: '맛있어 보여요',
                read: false,
                url: null,
                createdAt: new Date().toISOString()
            }
        ]),
    deleteNotification: vi.fn(() => Promise.resolve())
}))
vi.mock('@/hooks', () => ({ useUnreadNotificationCount: () => 1 }))
vi.mock('./useOpenNotification', () => ({
    useOpenNotification: () => ({ mutate: vi.fn(), isPending: false }),
    useMarkAllNotificationsRead: () => ({ mutate: vi.fn(), isPending: false })
}))

import { NotificationFeed } from './NotificationFeed'
import { SWIPE_HINT_KEY } from '@/lib/swipeHint'

const HINT = '알림을 왼쪽으로 밀면 지울 수 있어요.'

const show = () =>
    render(
        <QueryClientProvider
            client={
                new QueryClient({
                    defaultOptions: { queries: { retry: false } }
                })
            }>
            <MemoryRouter>
                <NotificationFeed />
            </MemoryRouter>
        </QueryClientProvider>
    )

describe('알림 밀어서 지우기 안내(C-QA14)', () => {
    beforeEach(() => localStorage.clear())
    afterEach(cleanup)

    it('처음에는 안내가 보이고 세 번 뒤에는 안 보인다', async () => {
        for (let i = 0; i < 3; i++) {
            show()
            expect(await screen.findByText(HINT)).toBeTruthy()
            cleanup()
        }
        show()
        await screen.findByText('새 댓글')
        expect(screen.queryByText(HINT)).toBeNull()
    })

    it('밀어서 열어 본 사람에게는 안내가 없다', async () => {
        localStorage.setItem(SWIPE_HINT_KEY, 'done')
        show()
        await screen.findByText('새 댓글')
        expect(screen.queryByText(HINT)).toBeNull()
    })

    it('삭제 버튼은 어떤 알림인지 읽히고, 초점이 오면 카드가 밀려 보인다', async () => {
        localStorage.setItem(SWIPE_HINT_KEY, 'done')
        show()
        const del = await screen.findByRole('button', {
            name: '새 댓글 알림 삭제하기'
        })
        const card = screen
            .getByRole('button', { name: /읽지 않음, 새 댓글/ })
            .closest('div[style]') as HTMLElement
        expect(card.style.transform).toBe('translateX(0px)')
        act(() => del.focus())
        expect(card.style.transform).toBe('translateX(-90px)')
        act(() => del.blur())
        expect(card.style.transform).toBe('translateX(0px)')
    })

    it('마우스로 밀어 열면 안내를 다시 보이지 않는다', async () => {
        show()
        expect(await screen.findByText(HINT)).toBeTruthy()
        const card = screen
            .getByRole('button', { name: /읽지 않음, 새 댓글/ })
            .closest('div[style]') as HTMLElement
        // 카드는 터치를 받는 환경이면 터치, 아니면 마우스로 끈다
        act(() => {
            if ('ontouchstart' in window) {
                fireEvent.touchStart(card, {
                    changedTouches: [{ clientX: 300 }]
                })
                fireEvent.touchEnd(card, { changedTouches: [{ clientX: 0 }] })
            } else {
                fireEvent.mouseDown(card, { clientX: 300 })
                fireEvent.mouseUp(card, { clientX: 0 })
            }
        })
        expect(card.style.transform).toBe('translateX(-90px)')
        expect(screen.queryByText(HINT)).toBeNull()
        expect(localStorage.getItem(SWIPE_HINT_KEY)).toBe('done')
    })
})
