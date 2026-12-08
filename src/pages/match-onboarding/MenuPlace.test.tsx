import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

// 식당 맞춤 메뉴(약속 장소가 식당일 때)
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const socketObj = {
    on: (e: string, h: Handler) => {
        handlers.set(e, [...(handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    emit: vi.fn()
}
const rerollMenu = vi.fn()
let initialState: unknown = null
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: socketObj,
        initialState,
        categories: [],
        withSeq: (p: unknown) => p,
        rerollMenu
    }),
    useRoomParticipants: () => []
}))

// 카카오 다시 찾기 결과를 시험에서 정한다
let resolved: { status: string; place?: { name?: string } } = {
    status: 'missing'
}
vi.mock('@/hooks/useResolvedPlace', () => ({
    useResolvedPlace: () => resolved
}))

import { MenuPage } from './MenuPage'
import { PlaceTypeChip } from '@/components/features/onboarding/PlaceTypeChip'
import { RestaurantCard } from '@/components/shared/RestaurantCard'

// 약속 장소가 식당일 때 식당 종류에 맞춘 메뉴 안내·후보 표시
const menuState = (place: unknown, fitsPlace: boolean) => ({
    stage: 'menu',
    initialState: {
        availableMenus: [
            { code: '01015009', label: '장어덮밥', fitsPlace },
            { code: '01016013', label: '장어초밥', fitsPlace }
        ],
        menuPerUserSelections: [],
        rerollsLeft: 2,
        ...(place ? { place } : {})
    }
})

afterEach(() => cleanup())
beforeEach(() => handlers.clear())

describe('식당 맞춤 메뉴', () => {
    it('약속 장소가 식당이면 다시 찾은 식당 이름과 종류로 안내한다', () => {
        resolved = { status: 'found', place: { name: '장어명가' } }
        initialState = menuState(
            {
                ref: { placeId: '777', query: '장어' },
                placeLabel: '장어',
                label: '장어'
            },
            true
        )
        render(<MenuPage />)
        expect(screen.getByText(/‘장어명가’\(장어\)에 어울리는/)).toBeTruthy()
    })

    it('카카오에서 못 찾으면 사용자가 친 검색어로 안내한다', () => {
        resolved = { status: 'missing' }
        initialState = menuState(
            {
                ref: { placeId: '777', query: '공릉 장어' },
                placeLabel: '공릉 장어',
                label: '장어'
            },
            true
        )
        render(<MenuPage />)
        expect(screen.getByText(/‘공릉 장어’\(장어\)에 어울리는/)).toBeTruthy()
    })

    it('식당이 아니거나 옛 서버면 안내를 보이지 않는다', () => {
        initialState = menuState(null, false)
        const { rerender } = render(<MenuPage />)
        expect(screen.queryByText(/어울리는/)).toBeNull()
        // place 는 왔지만 맞춘 메뉴가 하나도 없으면(모두 제외 등) 안내하지 않는다
        initialState = menuState(
            { ref: { query: '장어' }, placeLabel: '장어', label: '장어' },
            false
        )
        rerender(<MenuPage />)
        expect(screen.queryByText(/어울리는/)).toBeNull()
    })

    it('장소 후보 이름 옆에 식당 종류를 보인다(없으면 그리지 않음)', () => {
        const { container, rerender } = render(
            <PlaceTypeChip location={{ placeType: { label: '초밥·롤' } }} />
        )
        expect(screen.getByText('식당 · 초밥·롤')).toBeTruthy()
        rerender(<PlaceTypeChip location={{}} />)
        expect(container.textContent).toBe('')
    })

    it('식당 고르기에서 약속 장소 식당에 표시를 붙인다', () => {
        const base = {
            id: '777',
            place_name: '장어명가',
            category_name: '장어',
            category_group_name: '',
            distance: '',
            road_address_name: '서울',
            address_name: '',
            phone: '',
            selectUsers: []
        }
        const { rerender } = render(
            <MemoryRouter>
                <RestaurantCard
                    restaurant={{ ...base, pinned: true }}
                    onClick={() => {}}
                />
            </MemoryRouter>
        )
        expect(screen.getByText('약속 장소')).toBeTruthy()
        rerender(
            <MemoryRouter>
                <RestaurantCard
                    restaurant={base}
                    onClick={() => {}}
                />
            </MemoryRouter>
        )
        expect(screen.queryByText('약속 장소')).toBeNull()
    })
})
