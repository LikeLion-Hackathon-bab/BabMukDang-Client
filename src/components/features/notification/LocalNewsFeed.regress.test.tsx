import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

// C-OW2: 동네 소식에 섞여 오는 사장님 가게 소식
const getNotifications = vi.fn()
const markNotificationRead = vi.fn()
const deleteNotification = vi.fn()
const markAllNotificationsRead = vi.fn()
vi.mock('@/apis/notification', async importOriginal => ({
    ...(await importOriginal<typeof import('@/apis/notification')>()),
    getNotifications: (...a: unknown[]) => getNotifications(...a),
    markNotificationRead: (...a: unknown[]) => markNotificationRead(...a),
    deleteNotification: (...a: unknown[]) => deleteNotification(...a),
    markAllNotificationsRead: (...a: unknown[]) =>
        markAllNotificationsRead(...a)
}))
const createReport = vi.fn()
vi.mock('@/apis/report', async importOriginal => ({
    ...(await importOriginal<typeof import('@/apis/report')>()),
    createReport: (...a: unknown[]) => createReport(...a)
}))

// 빈 화면 그림(svg)은 jsdom 에서 못 그리므로 글자만 남긴다
vi.mock('@/components/features/home/noti/NotiEmptyState', () => ({
    NotiEmptyState: () => <p>업데이트된 동네 소식이 없어요</p>
}))

import { LocalNewsFeed } from './LocalNewsFeed'

function Providers({ children }: { children: ReactNode }) {
    const [cache] = useState(
        () => new QueryClient({ defaultOptions: { queries: { retry: false } } })
    )
    return (
        <QueryClientProvider client={cache}>
            <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
    )
}

const base = {
    category: 'LOCAL_NEWS',
    body: '',
    url: null,
    imageUrl: null,
    period: null,
    read: true,
    createdAt: '2026-12-01T10:00:00'
}
const notice = {
    ...base,
    id: 9,
    type: 'COMMERCIAL_NEWS',
    title: '상가 공지',
    source: 'NOTICE'
}
const owner = (over: Record<string, unknown> = {}) => ({
    ...base,
    id: 9,
    type: 'DISCOUNT_NEWS',
    title: '김밥 천 원 할인',
    source: 'OWNER',
    merchantName: '정문 김밥',
    kakaoPlaceUrl: 'https://place.map.kakao.com/123',
    ...over
})

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('동네 소식 사장님 가게 소식', () => {
    it('id 가 같아도 공지와 가게 소식을 둘 다 보인다', async () => {
        const warn = vi.spyOn(console, 'error').mockImplementation(() => {})
        getNotifications.mockResolvedValue([notice, owner()])
        render(
            <Providers>
                <LocalNewsFeed filterKey="restaurant" />
            </Providers>
        )
        expect(await screen.findByText('상가 공지')).toBeTruthy()
        expect(screen.getByText('김밥 천 원 할인')).toBeTruthy()
        expect(screen.getAllByRole('listitem')).toHaveLength(2)
        // 같은 key 경고가 없어야 한다
        expect(
            warn.mock.calls.some(c => String(c[0]).includes('same key'))
        ).toBe(false)
        warn.mockRestore()
    })

    it('가게 이름·분류 칩·카카오맵 링크를 안전하게 보인다', async () => {
        getNotifications.mockResolvedValue([owner()])
        render(
            <Providers>
                <LocalNewsFeed filterKey="restaurant" />
            </Providers>
        )
        expect(await screen.findByText('정문 김밥')).toBeTruthy()
        expect(screen.getByText('할인')).toBeTruthy()
        const link = screen.getByRole('link', { name: /카카오맵에서 보기/ })
        expect(link.getAttribute('href')).toBe(
            'https://place.map.kakao.com/123'
        )
        expect(link.getAttribute('target')).toBe('_blank')
        expect(link.getAttribute('rel')).toContain('noopener')
    })

    it('카카오맵 주소가 아니면 링크를 만들지 않는다', async () => {
        getNotifications.mockResolvedValue([
            owner({ kakaoPlaceUrl: 'javascript:alert(1)' })
        ])
        render(
            <Providers>
                <LocalNewsFeed filterKey="restaurant" />
            </Providers>
        )
        await screen.findByText('정문 김밥')
        expect(screen.queryByRole('link')).toBeNull()
    })

    it('신고는 OWNER_NEWS 로 열리고 읽음·지우기 API 는 부르지 않는다', async () => {
        getNotifications.mockResolvedValue([owner()])
        render(
            <Providers>
                <LocalNewsFeed filterKey="restaurant" />
            </Providers>
        )
        fireEvent.click(await screen.findByRole('button', { name: '신고' }))
        expect(await screen.findByText('가게 소식 신고하기')).toBeTruthy()
        fireEvent.click(screen.getByText('김밥 천 원 할인'))
        expect(markNotificationRead).not.toHaveBeenCalled()
        expect(deleteNotification).not.toHaveBeenCalled()
        expect(markAllNotificationsRead).not.toHaveBeenCalled()
    })

    it('소식이 없으면 빈 화면 안내를 보인다', async () => {
        getNotifications.mockResolvedValue([])
        render(
            <Providers>
                <LocalNewsFeed filterKey="restaurant" />
            </Providers>
        )
        expect(
            await screen.findByText('업데이트된 동네 소식이 없어요')
        ).toBeTruthy()
    })
})
