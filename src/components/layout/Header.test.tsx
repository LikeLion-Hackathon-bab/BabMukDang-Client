import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

const unread = { count: 0 }
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        config: {
            visible: true,
            showLeftButton: true,
            showRightButton: true,
            showCenterElement: false
        }
    }),
    useUnreadNotificationCount: () => unread.count
}))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/components/features/notification', async () => {
    const badge = await vi.importActual<Record<string, unknown>>(
        '@/components/features/notification/UnreadNotiBadge'
    )
    return badge
})

import { Header } from './Header'

describe('헤더 읽지 않은 알림 배지(13번 결함 3, F25)', () => {
    afterEach(cleanup)

    it('읽지 않은 알림이 있으면 수를 보이고 링크 이름에 넣는다', () => {
        unread.count = 3
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>
        )
        const link = screen.getByRole('link', {
            name: '알림, 읽지 않은 알림 3개'
        })
        expect(link.textContent).toBe('3')
    })

    it('없으면 배지 없이 "알림"', () => {
        unread.count = 0
        render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>
        )
        expect(screen.getByRole('link', { name: '알림' }).textContent).toBe('')
    })
})

describe('머리 영역 글 커서(HD-01)', () => {
    afterEach(cleanup)

    it('머리 영역은 글 선택을 꺼서 빈 곳을 눌러도 커서가 생기지 않는다', () => {
        const { container } = render(
            <MemoryRouter>
                <Header />
            </MemoryRouter>
        )
        expect(container.querySelector('header')?.classList).toContain(
            'select-none'
        )
    })
})
