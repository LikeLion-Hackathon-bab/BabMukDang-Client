// E2E-10 회귀: 고른 메뉴로 주변 식당 찾기(위치 거부·결과 없음·오류·늦게 온 응답·지도 SDK 실패).
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'

type Callback = (data: unknown[], status: string) => void
type Call = { keyword: string; cb: Callback; options: Record<string, unknown> }
const calls: Call[] = []
const fakeKakao = {
    maps: {
        services: {
            Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT', ERROR: 'ERROR' },
            SortBy: { DISTANCE: 'distance' }
        }
    }
}
const placesState = { broken: false }
const makePlaces = () => ({
    keywordSearch: (
        keyword: string,
        cb: Callback,
        options: Record<string, unknown>
    ) => calls.push({ keyword, cb, options })
})
const createPlaces = () => (placesState.broken ? null : makePlaces())
const map = vi.hoisted(() => ({
    isLoaded: true,
    error: null as null | 'missing-key' | 'load-failed'
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        setTitle: () => {},
        showCenterElement: () => {},
        resetHeader: () => {}
    }),
    // 실제 훅처럼 createPlaces 는 같은 함수를 돌려준다.
    useKakaoMap: () => ({
        isLoaded: map.isLoaded,
        error: map.error,
        kakao: map.isLoaded ? fakeKakao : null,
        createPlaces
    })
}))

import { NearbyPlacesPage } from './NearbyPlacesPage'

const place = (
    id: string,
    name: string,
    over: Record<string, string> = {}
) => ({
    id,
    place_name: name,
    category_name: '음식점 > 한식 > 찌개,전골',
    address_name: '서울 강남구 역삼동 1',
    road_address_name: '서울 강남구 테헤란로 1',
    place_url: `https://place.map.kakao.com/${id}`,
    distance: '350',
    ...over
})

type Geo = 'ok' | 'denied'
const setGeo = (mode: Geo) => {
    Object.defineProperty(navigator, 'geolocation', {
        configurable: true,
        value: {
            getCurrentPosition: (
                ok: (p: unknown) => void,
                fail: (e: unknown) => void
            ) =>
                mode === 'ok'
                    ? ok({ coords: { longitude: 127.03, latitude: 37.5 } })
                    : fail({ code: 1 })
        }
    })
}

function setup(menu = '김치찌개') {
    render(
        <MemoryRouter
            initialEntries={[
                `/recommend/places?menu=${encodeURIComponent(menu)}`
            ]}>
            <NearbyPlacesPage />
        </MemoryRouter>
    )
}

beforeEach(() => {
    calls.length = 0
    placesState.broken = false
    map.isLoaded = true
    map.error = null
    setGeo('ok')
})
afterEach(cleanup)

describe('주변 식당 찾기', () => {
    it('현재 위치 근처 음식점(FD6)을 거리순으로 찾고 카드로 보인다', async () => {
        setup()
        await waitFor(() => expect(calls).toHaveLength(1))
        expect(calls[0].keyword).toBe('김치찌개')
        expect(calls[0].options).toMatchObject({
            category_group_code: 'FD6',
            x: 127.03,
            y: 37.5,
            sort: 'distance'
        })
        act(() =>
            calls[0].cb(
                [
                    place('1', '역삼 김치찌개'),
                    place('2', '나쁜 링크', {
                        place_url: 'javascript:alert(1)'
                    })
                ],
                'OK'
            )
        )
        expect(
            screen.getByRole('heading', { name: '역삼 김치찌개' })
        ).toBeTruthy()
        expect(screen.getAllByText(/350m/).length).toBe(2)
        expect(screen.getAllByText(/테헤란로 1/).length).toBe(2)
        const link = screen.getByRole('link', {
            name: '역삼 김치찌개 카카오맵에서 보기 (새 창)'
        })
        expect(link.getAttribute('href')).toBe('https://place.map.kakao.com/1')
        expect(link.getAttribute('target')).toBe('_blank')
        expect(link.getAttribute('rel')).toContain('noopener')
        expect(
            screen.queryByRole('link', {
                name: '나쁜 링크 카카오맵에서 보기 (새 창)'
            })
        ).toBeNull()
    })

    it('늦게 온 이전 응답은 새 결과를 덮지 않는다', async () => {
        setup()
        await waitFor(() => expect(calls).toHaveLength(1))
        fireEvent.change(screen.getByLabelText('메뉴 이름'), {
            target: { value: '냉면' }
        })
        fireEvent.click(screen.getByRole('button', { name: '찾기' }))
        await waitFor(() => expect(calls).toHaveLength(2))
        expect(calls[1].keyword).toBe('냉면')
        act(() => calls[1].cb([place('9', '을지 냉면')], 'OK'))
        act(() => calls[0].cb([place('1', '역삼 김치찌개')], 'OK'))
        expect(screen.getByRole('heading', { name: '을지 냉면' })).toBeTruthy()
        expect(
            screen.queryByRole('heading', { name: '역삼 김치찌개' })
        ).toBeNull()
    })

    it('위치를 거부하면 키워드만으로 찾고 안내한다', async () => {
        setGeo('denied')
        setup()
        await waitFor(() => expect(calls).toHaveLength(1))
        expect(calls[0].options).toEqual({ category_group_code: 'FD6' })
        expect(
            screen.getByText(/위치 권한이 없어 거리순으로 찾지 못했어요/)
        ).toBeTruthy()
    })

    it('결과가 없으면 알린다', async () => {
        setup()
        await waitFor(() => expect(calls).toHaveLength(1))
        act(() => calls[0].cb([], 'ZERO_RESULT'))
        expect(screen.getByText(/파는 식당이 없어요/)).toBeTruthy()
    })

    it('검색 오류면 알리고 다시 시도한다', async () => {
        setup()
        await waitFor(() => expect(calls).toHaveLength(1))
        act(() => calls[0].cb([], 'ERROR'))
        expect(screen.getByRole('alert').textContent).toContain(
            '식당을 찾지 못했어요'
        )
        fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
        expect(calls).toHaveLength(2)
        expect(calls[1].keyword).toBe('김치찌개')
    })

    it('지도 SDK를 못 받으면 안내하고 다시 시도로 새로 붙인다', async () => {
        map.isLoaded = false
        map.error = 'load-failed'
        setup()
        expect(screen.getByRole('alert').textContent).toContain(
            '지도를 불러오지 못했어요'
        )
        expect(calls).toHaveLength(0)
        map.isLoaded = true
        map.error = null
        fireEvent.click(screen.getByRole('button', { name: '다시 시도' }))
        await waitFor(() => expect(calls).toHaveLength(1))
    })

    it('키가 없으면 다시 시도 없이 안내만 한다', () => {
        map.isLoaded = false
        map.error = 'missing-key'
        setup()
        expect(screen.getByRole('alert').textContent).toContain(
            '지금은 지도를 불러올 수 없어요'
        )
        expect(screen.queryByRole('button', { name: '다시 시도' })).toBeNull()
    })

    it('메뉴 없이 들어오면 이름을 넣으라고 안내한다', () => {
        render(
            <MemoryRouter initialEntries={['/recommend/places']}>
                <NearbyPlacesPage />
            </MemoryRouter>
        )
        expect(screen.getByText(/메뉴 이름을 넣고 찾기를/)).toBeTruthy()
        expect(calls).toHaveLength(0)
    })

    it('장소 검색 객체를 못 만들면 오류를 알린다', async () => {
        placesState.broken = true
        setup()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '식당을 찾지 못했어요'
        )
    })
})
