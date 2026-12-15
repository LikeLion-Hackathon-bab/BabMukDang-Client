// C-QA1: 동네소식 첫 칩이 '우리 학교 제휴'라 가게 소식(할인 소식)이 먼저 안 보였다.
import { cleanup, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ calls: [] as unknown[][] }))

vi.mock('@/apis/notification', () => ({
    getNotifications: (...args: unknown[]) => {
        h.calls.push(args)
        return Promise.resolve([
            {
                id: 1,
                type: 'DISCOUNT_NEWS',
                title: '점심 김밥 10% 할인',
                createdAt: new Date().toISOString(),
                period: null,
                url: null
            }
        ])
    }
}))

import { LOCAL_NEWS_FILTER_LIST } from '@/constants/filters'
import { LocalNewsFeed } from './LocalNewsFeed'

describe('동네소식 첫 칩(C-QA1)', () => {
    afterEach(() => {
        cleanup()
        h.calls.length = 0
    })

    it('첫 칩은 전체다', () => {
        expect(LOCAL_NEWS_FILTER_LIST[0]).toEqual({ key: 'all', label: '전체' })
    })

    it('전체는 분류 없이 불러와 가게 소식도 보인다', async () => {
        render(
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } }
                    })
                }>
                <MemoryRouter>
                    <LocalNewsFeed filterKey="all" />
                </MemoryRouter>
            </QueryClientProvider>
        )
        expect(await screen.findByText('점심 김밥 10% 할인')).toBeTruthy()
        expect(h.calls[0]).toEqual(['LOCAL_NEWS', []])
    })
})
