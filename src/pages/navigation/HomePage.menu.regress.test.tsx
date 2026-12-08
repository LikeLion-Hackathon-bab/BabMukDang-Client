// E-02: 홈 배너 "오늘 ○○ 어때요?"가 내 알레르기·못 먹는 것에 걸리는 메뉴를 권하지 않는다.
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
    profile: undefined as unknown,
    pending: false,
    onRefresh: null as null | (() => Promise<unknown>)
}))

vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setLeftElement: () => {},
        hideCenterElement: () => {},
        resetHeader: () => {},
        showRightButton: () => {}
    })
}))
vi.mock('@/assets/icons', () => ({ LogoTextIcon: () => null }))
vi.mock('@/components', () => ({
    PostCard: () => null,
    PostEmptyView: () => null,
    UploadButton: () => null
}))
vi.mock('@/components/features/home/PullRefreshIndicator', () => ({
    PullRefreshIndicator: () => null
}))
vi.mock('@/query', () => ({
    useGetHomeArticles: () => ({
        posts: [],
        isLoading: false,
        error: null,
        refetch: () => Promise.resolve({ isError: false }),
        hasNextPage: false,
        fetchNextPage: () => {},
        isFetchingNextPage: false,
        isFetchNextPageError: false,
        isFetching: false
    })
}))
vi.mock('@/components/features/home/ActiveRoomBar', () => ({
    ActiveRoomBar: () => null
}))
vi.mock('@/query/profileQuery', () => ({
    useGetMyProfileDetail: () => ({ data: h.profile, isPending: h.pending })
}))
vi.mock('@/hooks/usePullToRefresh', () => ({
    usePullToRefresh: (_ref: unknown, onRefresh: () => Promise<unknown>) => {
        h.onRefresh = onRefresh
        return { refresh: onRefresh, isRefreshing: () => false }
    }
}))

import { PULL_MENUS, menuAvoidOf, menuIsAvoided } from '@/lib/pullRefresh'
import { HomePage } from './HomePage'

const draw = () =>
    render(
        <MemoryRouter>
            <HomePage />
        </MemoryRouter>
    )
const banner = () => screen.getByRole('link').textContent ?? ''

describe('홈 메뉴 배너(E-02)', () => {
    beforeEach(() => {
        sessionStorage.clear()
        h.pending = false
    })
    afterEach(cleanup)

    it('갑각류·밀가루 알레르기면 새로고침해도 걸리는 메뉴를 권하지 않는다', async () => {
        const detail = {
            allergies: [
                { code: '90020005', label: '갑각류' },
                { code: '90020007', label: '밀가루' }
            ],
            dislikes: []
        }
        h.profile = { data: detail }
        draw()
        const avoid = menuAvoidOf(detail)
        for (let i = 0; i < 15; i++) {
            await act(async () => {
                await h.onRefresh?.()
            })
            const shown = PULL_MENUS.find(m => banner().includes(m.name))
            expect(shown).toBeTruthy()
            expect(menuIsAvoided(shown!, avoid)).toBe(false)
        }
    })

    it('지난번에 저장한 메뉴가 지금 걸리면 보이지 않는다', () => {
        sessionStorage.setItem(
            'home.menuPick',
            JSON.stringify({ id: '02011029' })
        )
        h.profile = {
            data: {
                allergies: [{ code: '90020005', label: '갑각류' }],
                dislikes: []
            }
        }
        draw()
        expect(banner()).not.toContain('짬뽕')
        expect(banner()).toContain('오늘은 뭐 먹을까요?')
    })

    it('전부 걸리면 메뉴 없이 "오늘은 뭐 먹을까요?"', async () => {
        h.profile = {
            data: {
                allergies: [
                    '90020001',
                    '90020002',
                    '90020004',
                    '90020005',
                    '90020006',
                    '90020007'
                ].map(code => ({ code, label: '' })),
                dislikes: [
                    '90020008',
                    '90020009',
                    '90020010',
                    '90020011',
                    '90020012'
                ].map(code => ({ code, label: '' })),
                customDislikedFoods: [
                    '국',
                    '찌개',
                    '밥',
                    '고기',
                    '탕',
                    '닭',
                    '찜'
                ]
            }
        }
        draw()
        await act(async () => {
            await h.onRefresh?.()
        })
        expect(banner()).toContain('오늘은 뭐 먹을까요?')
    })

    it('프로필을 받는 동안은 배너 글을 비워 두고, 받으면 메뉴를 보인다(글이 바뀌며 튀지 않게)', () => {
        h.profile = undefined
        h.pending = true
        sessionStorage.setItem(
            'home.menuPick',
            JSON.stringify({ id: '06012005' })
        )
        const view = draw()
        const text = screen.getByRole('link').querySelector('[aria-busy]')
        expect(text?.className).toContain('invisible')
        expect(banner()).not.toContain('불고기')
        h.profile = { data: { allergies: [], dislikes: [] } }
        h.pending = false
        view.rerender(
            <MemoryRouter>
                <HomePage />
            </MemoryRouter>
        )
        expect(banner()).toContain('불고기')
        expect(screen.getByRole('link').querySelector('[aria-busy]')).toBeNull()
    })

    it('프로필을 못 받았으면 메뉴 없이 묻는다', () => {
        h.profile = undefined
        sessionStorage.setItem(
            'home.menuPick',
            JSON.stringify({ id: '06012005' })
        )
        draw()
        expect(banner()).toContain('오늘은 뭐 먹을까요?')
    })
})
