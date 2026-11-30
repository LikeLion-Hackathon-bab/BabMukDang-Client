import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('../features/onboarding', () => ({ FriendProfileList: () => null }))

import { RestaurantCard } from './RestaurantCard'

const restaurant = {
    id: 'r3',
    place_name: '노원 손칼국수',
    category_name: '음식점 > 한식 > 국수',
    category_group_name: '음식점',
    distance: '240',
    road_address_name: '서울 노원구',
    address_name: '',
    phone: '',
    selectUsers: []
}

describe('식당 카드 지도 번호 버튼(7번)', () => {
    afterEach(cleanup)

    it('번호 버튼은 지도만 옮기고 투표하지 않는다', () => {
        const vote = vi.fn()
        const show = vi.fn()
        render(
            <RestaurantCard
                restaurant={restaurant}
                onClick={vote}
                order={3}
                onShowOnMap={show}
            />
        )
        fireEvent.click(
            screen.getByRole('button', {
                name: '3번 노원 손칼국수 지도에서 보기'
            })
        )
        expect(show).toHaveBeenCalledWith(restaurant)
        expect(vote).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: '노원 손칼국수' }))
        expect(vote).toHaveBeenCalledTimes(1)
    })

    it('지도 없이 쓰는 곳(번호 없음)에는 번호 버튼을 내지 않는다', () => {
        render(
            <RestaurantCard
                restaurant={restaurant}
                onClick={() => {}}
            />
        )
        expect(
            screen.queryByRole('button', { name: /지도에서 보기/ })
        ).toBeNull()
    })
})
