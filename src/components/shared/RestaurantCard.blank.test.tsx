import { cleanup, render } from '@testing-library/react'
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
const renderCard = (distance: string) =>
    render(
        <MemoryRouter>
            <RestaurantCard
                restaurant={{ ...base, distance }}
                onClick={() => {}}
            />
        </MemoryRouter>
    )

describe('식당 카드 거리 값이 공백뿐일 때(C-F10b)', () => {
    afterEach(cleanup)

    it.each(['  ', '\t', ' \n '])('%j 이면 거리를 숨긴다', distance => {
        const { container } = renderCard(distance)
        expect(container.textContent).not.toMatch(/NaN|km|\dm/)
    })

    it('앞뒤 공백이 있는 숫자는 그대로 보인다', () => {
        const { getByText } = renderCard(' 85 ')
        expect(getByText('85m')).toBeTruthy()
    })
})
