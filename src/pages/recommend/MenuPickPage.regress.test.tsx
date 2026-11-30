// E2E-10 회귀: 추천 없이 메뉴를 직접 고르는 화면(검색·사진 격자·불러오기 실패).
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const navigate = vi.fn()
vi.mock('react-router-dom', async orig => ({
    ...(await orig<typeof import('react-router-dom')>()),
    useNavigate: () => navigate
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setTitle: () => {},
        showCenterElement: () => {},
        resetHeader: () => {}
    })
}))
const load = vi.hoisted(() => vi.fn())
vi.mock('@/lib/menuCategories', async orig => ({
    ...(await orig<typeof import('@/lib/menuCategories')>()),
    loadMenuCategories: () => load()
}))

import { MenuPickPage } from './MenuPickPage'

const cat = (id: string, name: string) => ({
    id,
    name,
    aspectRatio: 1,
    placeholder: { blurhash: '', thumbhashDataURL: 'data:,' },
    images: { src: `/${id}.jpg`, avifSrcset: `/${id}.avif 1x` }
})
const sample = [
    cat('11011001', '김치찌개'),
    cat('11011002', '된장찌개'),
    cat('12011001', '비빔밥'),
    cat('00000000', 'blank'),
    cat('spoon', '숟가락'),
    cat('99', '식별불가')
]

function setup() {
    const cache = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    render(
        <QueryClientProvider client={cache}>
            <MemoryRouter>
                <MenuPickPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

beforeEach(() => {
    vi.stubEnv('VITE_CDN_URL', 'https://cdn.test')
})
afterEach(() => {
    vi.unstubAllEnvs()
    cleanup()
    vi.clearAllMocks()
})

describe('메뉴 직접 고르기', () => {
    it('음식 아닌 항목을 빼고, 사진은 첫 줄만 바로 받는다', async () => {
        load.mockResolvedValue([
            ...sample,
            ...Array.from({ length: 8 }, (_, i) => cat(`2${i}`, `메뉴${i}`))
        ])
        setup()
        const list = await screen.findByRole('list', { name: '메뉴 목록' })
        expect(list.textContent).toContain('김치찌개')
        expect(list.textContent).not.toContain('blank')
        expect(list.textContent).not.toContain('숟가락')
        expect(list.textContent).not.toContain('식별불가')
        const lazy = list.querySelectorAll('img[loading="lazy"]')
        const eager = list.querySelectorAll('img[loading="eager"]')
        expect(eager.length).toBe(6)
        expect(lazy.length).toBe(5)
    })

    it('이름으로 거르고, 고르면 그 이름으로 주변 식당을 찾는다', async () => {
        load.mockResolvedValue(sample)
        setup()
        await screen.findByRole('list', { name: '메뉴 목록' })
        fireEvent.change(screen.getByLabelText('메뉴 이름'), {
            target: { value: '찌개' }
        })
        const list = screen.getByRole('list', { name: '메뉴 목록' })
        expect(list.textContent).toContain('된장찌개')
        expect(list.textContent).not.toContain('비빔밥')
        fireEvent.click(screen.getByRole('button', { name: '된장찌개' }))
        expect(navigate).toHaveBeenCalledWith(
            `/recommend/places?menu=${encodeURIComponent('된장찌개')}`
        )
    })

    it('맞는 사진이 없어도 쓴 이름 그대로 찾을 수 있다', async () => {
        load.mockResolvedValue(sample)
        setup()
        await screen.findByRole('list', { name: '메뉴 목록' })
        fireEvent.change(screen.getByLabelText('메뉴 이름'), {
            target: { value: '마라탕' }
        })
        expect(screen.getByRole('status').textContent).toContain('마라탕')
        fireEvent.click(
            screen.getByRole('button', { name: "'마라탕' 파는 주변 식당 찾기" })
        )
        expect(navigate).toHaveBeenCalledWith(
            `/recommend/places?menu=${encodeURIComponent('마라탕')}`
        )
    })

    it('목록을 못 받으면 알리고 다시 시도할 수 있다. 직접 쓴 이름은 그대로 찾는다', async () => {
        load.mockRejectedValueOnce(new Error('503')).mockResolvedValueOnce(
            sample
        )
        setup()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '메뉴 사진을 불러오지 못했어요'
        )
        fireEvent.change(screen.getByLabelText('메뉴 이름'), {
            target: { value: '쌀국수' }
        })
        fireEvent.submit(screen.getByRole('search'))
        expect(navigate).toHaveBeenCalledWith(
            `/recommend/places?menu=${encodeURIComponent('쌀국수')}`
        )
        fireEvent.change(screen.getByLabelText('메뉴 이름'), {
            target: { value: '' }
        })
        fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
        expect(
            await screen.findByRole('list', { name: '메뉴 목록' })
        ).toBeTruthy()
    })
})
