import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSocketEvents } from '@/test/fakeSocket'
import { PLACE_SEARCH_RADIUS_M } from '@/lib/placeRef'

// 조율방 장소 검색에서 결과가 없을 때 보이는 안내(C-PS3, #432 리뷰 메모)
const events = createSocketEvents()
const socketObj = { on: events.on, off: events.off, emit: vi.fn() }

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: socketObj,
        initialState: null,
        locationInitial: '',
        withSeq: (p: unknown) => p
    })
}))

// 카카오 검색이 넘겨받은 옵션과, 돌려줄 상태
let searchStatus = 'ZERO_RESULT'
let lastOptions: unknown
let mapCenter: unknown = null
const kakao = {
    maps: {
        LatLng: class {
            constructor(
                public lat: number,
                public lng: number
            ) {}
        },
        services: { Status: { OK: 'OK', ZERO_RESULT: 'ZERO_RESULT' } }
    }
}
vi.mock('@/hooks', async () => {
    const actual = await vi.importActual<Record<string, unknown>>('@/hooks')
    return {
        ...actual,
        useKakaoMap: () => ({
            isLoaded: true,
            error: null,
            kakao,
            createPlaces: () => ({
                keywordSearch: (
                    _q: string,
                    cb: (data: unknown[], status: string) => void,
                    options?: unknown
                ) => {
                    lastOptions = options
                    cb([], searchStatus)
                }
            })
        }),
        useResolvedPlaces: () => []
    }
})
// 지도 컴포넌트는 그리지 않고, 지도 가운데만 정해 준다
vi.mock('@/components', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/components')
    return {
        ...actual,
        KakaoMap: ({ ref }: { ref?: { current: unknown } }) => {
            if (ref && mapCenter)
                ref.current = {
                    panTo: () => {},
                    getCenter: () => mapCenter
                }
            return null
        }
    }
})
vi.mock('@/lib/roomMapCenter', async () => {
    const actual = await vi.importActual<Record<string, unknown>>(
        '@/lib/roomMapCenter'
    )
    return {
        ...actual,
        resolveRoomMapCenter: () => new Promise(() => {})
    }
})

import { LocationSelectionPage } from './LocationSelectionPage'

const search = (text: string) => {
    const input = screen.getByRole('searchbox', { name: '장소 검색하기' })
    fireEvent.change(input, { target: { value: text } })
    fireEvent.click(screen.getByRole('button', { name: '검색' }))
}

afterEach(() => cleanup())
beforeEach(() => {
    events.handlers.clear()
    searchStatus = 'ZERO_RESULT'
    lastOptions = undefined
    mapCenter = null
})

describe('장소 검색 결과 없음', () => {
    it('지도 가운데 근처에서 찾았으면 검색 반경과 같은 km 로 알린다', async () => {
        mapCenter = { getLat: () => 37.5, getLng: () => 127.0 }
        render(<LocationSelectionPage />)
        await act(async () => {})
        search('없는식당')
        expect(lastOptions).toMatchObject({ radius: PLACE_SEARCH_RADIUS_M })
        expect(screen.getByRole('status').textContent).toBe(
            `근처 ${PLACE_SEARCH_RADIUS_M / 1000}km 안에 검색 결과가 없어요.`
        )
        expect(screen.queryByRole('list', { name: '장소 검색 결과' })).toBe(
            null
        )
    })

    it('기준점이 없으면 반경 없이 결과 없음만 알린다', async () => {
        render(<LocationSelectionPage />)
        await act(async () => {})
        search('없는식당')
        expect(lastOptions).toBeUndefined()
        expect(screen.getByRole('status').textContent).toBe(
            '검색 결과가 없어요.'
        )
    })
})
