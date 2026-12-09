// C-UI6: 상세를 못 불러오면 공통 LoadError(문구 alert + '다시 불러오기')를 쓰고, 404 면 버튼을 내지 않는다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const api = vi.hoisted(() => ({
    createReport: vi.fn(),
    blockMember: vi.fn()
}))
vi.mock('@/apis/report', () => ({
    createReport: (b: unknown) => api.createReport(b),
    blockMember: (id: number) => api.blockMember(id),
    unblockMember: vi.fn(),
    getBlocks: vi.fn(),
    getMyReports: vi.fn()
}))
vi.mock('@/apis/client', () => ({ client: {}, tokenSubject: () => null }))
vi.mock('@/store', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('@/store')),
    useAuthStore: Object.assign(() => ({ userId: '1' }), {
        subscribe: () => () => {},
        getState: () => ({ userId: '1' })
    })
}))
vi.mock('@/assets/icons', async () => {
    const I = () => <svg />
    return {
        ...(await vi.importActual<Record<string, unknown>>('@/assets/icons')),
        BackIcon: I,
        LocationGrayIcon: I,
        PeopleGrayIcon: I,
        TimeGrayIcon: I,
        KebabIcon: I
    }
})
vi.mock('./MeetingPlaceMap', () => ({ MeetingPlaceMap: () => null }))

import { MeetingDetailView } from './MeetingDetailView'
import type { MeetingResponse } from '@/apis/meeting'

const meeting: MeetingResponse = {
    id: 3,
    participants: [
        { userId: 1, name: '김민준' },
        { userId: 2, name: '이서연' }
    ],
    location: '역삼역',
    time: '2026-12-05T12:00:00',
    restaurant: '김치찌개 식당',
    isCompleted: true,
    restaurantType: ''
}

function draw(props: { notFound?: boolean; onRetry?: () => void } = {}) {
    const qc = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    render(
        <QueryClientProvider client={qc}>
            <MemoryRouter>
                <MeetingDetailView
                    meeting={meeting}
                    isLoading={false}
                    isError
                    notFound={props.notFound}
                    onRetry={props.onRetry ?? vi.fn()}
                />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

describe('MeetingDetailView 불러오기 실패 (C-UI6)', () => {
    afterEach(() => cleanup())

    it('오류 문구는 alert 로 읽히고 다시 불러오기를 누르면 onRetry 를 부른다', () => {
        const onRetry = vi.fn()
        draw({ onRetry })
        expect(screen.getByRole('alert').textContent).toBe(
            '상세를 불러오지 못했어요.'
        )
        fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
        expect(onRetry).toHaveBeenCalledTimes(1)
    })

    it('지워진 밥약(404)이면 다시 불러오기를 내지 않는다', () => {
        draw({ notFound: true })
        expect(screen.getByRole('alert').textContent).toContain(
            '찾을 수 없어요'
        )
        expect(
            screen.queryByRole('button', { name: '다시 불러오기' })
        ).toBeNull()
    })
})
