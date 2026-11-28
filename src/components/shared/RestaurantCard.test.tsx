import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('../features/onboarding', () => ({ FriendProfileList: () => null }))

import { RestaurantCard } from './RestaurantCard'

const base = {
    id: '1',
    place_name: '확정 초밥집',
    category_name: '음식점 > 일식',
    category_group_name: '음식점',
    road_address_name: '서울 마포구',
    address_name: '',
    phone: '',
    selectUsers: []
}
const renderCard = (distance: string, gps?: unknown) =>
    render(
        <MemoryRouter>
            <RestaurantCard
                restaurant={{ ...base, distance }}
                gps={gps}
                onClick={() => {}}
            />
        </MemoryRouter>
    )

describe('식당 카드 거리 표시(12번 D-F1, F10)', () => {
    afterEach(cleanup)

    it('GPS 가 있어도 거리는 한 번만', () => {
        renderCard('85', { current: { latitude: 37.5, longitude: 127 } })
        expect(screen.getAllByText('85m')).toHaveLength(1)
    })

    it('1km 이상은 km', () => {
        renderCard('1530')
        expect(screen.getByText('1.5km')).toBeTruthy()
    })

    it('거리가 비었으면 NaN 없이 숨긴다', () => {
        const { container } = renderCard('')
        expect(container.textContent).not.toContain('NaN')
    })
})
