import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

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
    distance: '85',
    road_address_name: '서울 마포구',
    address_name: '',
    phone: '',
    selectUsers: []
}
// 라우터 없이 렌더한다. 외부 링크는 라우터 Link 가 아니어야 한다.
const renderCard = (place_url?: string) =>
    render(
        <RestaurantCard
            restaurant={{ ...base, place_url }}
            onClick={() => {}}
        />
    )

describe('식당 정보 외부 링크(C-SEC2)', () => {
    afterEach(cleanup)

    it('카카오 장소 주소는 새 창 <a> 로 연다', () => {
        renderCard('http://place.map.kakao.com/12345')
        const link = screen.getByRole('link', {
            name: '카카오맵에서 메뉴·사진·리뷰 보기 (새 창)'
        })
        // 카카오 주소는 https 로 올려서 연다
        expect(link.getAttribute('href')).toBe(
            'https://place.map.kakao.com/12345'
        )
        expect(link.getAttribute('target')).toBe('_blank')
        expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    })

    it.each([
        'javascript:alert(1)',
        'data:text/html,hi',
        '/restaurants/1',
        'not a url',
        ''
    ])('http(s) 가 아닌 주소(%s)는 링크를 그리지 않는다', url => {
        renderCard(url)
        expect(screen.queryByRole('link')).toBeNull()
        expect(screen.queryByText('카카오맵에서 메뉴·리뷰 보기')).toBeNull()
    })
})
