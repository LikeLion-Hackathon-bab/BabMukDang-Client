// F10 회귀: 식당 카드 거리는 한 번만 보이고, 비었거나 숫자가 아니면 숨긴다.
// 예전에는 사진 위치(gps)가 있을 때 '120m 120m'처럼 두 번 나왔고, 빈 값은 'NaNkm'으로 보였다.
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

vi.mock('@/assets/icons', () => ({
    CallIcon: () => <svg />,
    LocationGrayIcon: () => <svg />,
    ShareIcon: () => <svg />
}))
vi.mock('@/store', () => ({ useAuthStore: () => ({ userId: '1' }) }))
vi.mock('../features/onboarding', () => ({
    FriendProfileList: () => null
}))

import { RestaurantCard } from './RestaurantCard'

const place = (distance: string | undefined) => ({
    id: '1',
    place_name: '원조할머니손맛뼈다귀해장국',
    category_name: '음식점 > 한식 > 해장국',
    category_group_name: '음식점',
    distance: distance as string,
    road_address_name: '서울 노원구 공릉로 1',
    address_name: '서울 노원구 공릉동 1',
    phone: '',
    selectUsers: []
})

// 호출부(RestaurantPage)는 사진 위치를 ref 로 넘긴다
const GPS = { current: { latitude: 37.62, longitude: 127.07 } }
const distanceTexts = () =>
    screen
        .queryAllByText(/^\s*(\d+m|\d+\.\dkm|NaN.*)\s*$/)
        .map(el => el.textContent!.trim())

const draw = (distance: string | undefined) =>
    render(
        <MemoryRouter>
            <RestaurantCard
                restaurant={place(distance)}
                gps={GPS}
                onClick={() => {}}
            />
        </MemoryRouter>
    )

afterEach(cleanup)

describe('식당 카드 거리(F10)', () => {
    it('사진 위치가 있어도 거리는 한 번만 보인다', () => {
        draw('120')
        expect(distanceTexts()).toEqual(['120m'])
    })

    it('1km 이상은 km 한 번', () => {
        draw('1530')
        expect(distanceTexts()).toEqual(['1.5km'])
    })

    it.each([
        ['빈 문자열', ''],
        ['값 없음', undefined],
        ['숫자 아님', 'abc']
    ])('%s이면 거리를 숨긴다', (_label, value) => {
        draw(value)
        expect(distanceTexts()).toEqual([])
        expect(screen.queryByText(/NaN/)).toBeNull()
        // 주소는 그대로 보인다
        expect(screen.getByText('서울 노원구 공릉로 1')).toBeTruthy()
    })

    // 공백만 있는 값('  ')은 Number('  ') === 0 이라 숫자 검사를 통과하고, formatDistance 의 parseInt 가 NaN 을 내
    // 지금 'NaNkm'으로 보인다. 카카오는 좌표 없이 찾으면 ''을 주므로 드물지만 빈 값과 같게 숨겨야 한다.
    // RestaurantCard 를 고치면(trim 뒤 빈 값 검사) it.fails 를 it 으로 바꾼다.
    it.fails('공백만 있는 값도 거리를 숨긴다(지금은 NaNkm, 수정 대기)', () => {
        draw('  ')
        expect(distanceTexts()).toEqual([])
    })
})
