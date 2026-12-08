import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/apis/friends', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/friends')
    return {
        ...actual,
        getFriendMeals: vi.fn().mockResolvedValue({
            data: [
                { memberId: 2, userName: '서연' },
                { memberId: -1, userName: '시연용' }
            ]
        })
    }
})
vi.mock('@/apis/upload', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/upload')
    return {
        ...actual,
        checkPickedFile: vi.fn(),
        checkPickedImageReadable: vi.fn().mockResolvedValue(undefined)
    }
})

import type { MeetingResponse } from '@/apis/meeting'
import { useArticleStore, useAuthStore } from '@/store'
import { MeetingAttendanceActions } from './MeetingAttendanceActions'

const done: MeetingResponse = {
    id: 5,
    participants: [
        { userId: 1, name: '민준', attended: true },
        { userId: 2, name: '서연', attended: true },
        { userId: 3, name: '지우', attended: false }
    ],
    location: '역삼역',
    time: '12월 4일 19:00',
    restaurant: '국밥 식당',
    isCompleted: true,
    restaurantType: '',
    type: 'ANNOUNCEMENT',
    detailPath: '/meetings/5',
    status: 'CONFIRMED',
    completion: 'COMPLETED',
    myAttendance: 'ATTENDED',
    canConfirmAttendance: false,
    attendanceDeadline: '2026-12-05T19:00:00+09:00',
    attendedCount: 2,
    place: { placeId: '777', restaurantRef: { query: '국밥', placeId: '777' } }
}

function renderWith(meeting: MeetingResponse) {
    const qc = new QueryClient()
    render(
        <QueryClientProvider client={qc}>
            <MemoryRouter initialEntries={['/meeting/5']}>
                <Routes>
                    <Route
                        path="/meeting/5"
                        element={<MeetingAttendanceActions meeting={meeting} />}
                    />
                    <Route
                        path="/upload"
                        element={<p>올리기 화면</p>}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

beforeEach(() => {
    useAuthStore.setState({ userId: '1' })
    useArticleStore.setState({ draft: null, image: null })
})
afterEach(() => cleanup())

// 함께 먹은 밥약 → 같이 먹은 밥 인증(D-01, D-09)
describe('밥약 완료 뒤 인증 올리기', () => {
    it('완료된 밥약에 버튼이 있고, 사진을 고르면 친구·끼니·식당을 채워 올리기 화면으로 간다', async () => {
        renderWith(done)
        expect(
            screen.getByRole('button', { name: '같이 먹은 밥 인증 올리기' })
        ).toBeTruthy()
        const file = new File(['x'], 'bob.jpg', { type: 'image/jpeg' })
        fireEvent.change(screen.getByTestId('meeting-post-input'), {
            target: { files: [file] }
        })
        await screen.findByText('올리기 화면')
        const s = useArticleStore.getState()
        expect(s.image).toBe(file)
        expect(s.method).toBe('ALBUM')
        expect(s.draft).toEqual({
            taggedMemberIds: [2],
            mealTime: '18:00:00',
            restaurant: {
                placeId: '777',
                placeUrl: null,
                query: '국밥',
                label: '국밥 식당'
            },
            restaurantLabel: '국밥 식당'
        })
    })

    it('못 갔다고 남긴 사람에게는 버튼 대신 나눠 쓴 문구', async () => {
        renderWith({ ...done, myAttendance: 'ABSENT' })
        expect(
            screen.getByText(
                '친구들은 함께 먹은 밥약으로 기록됐어요. 나는 못 갔다고 남겼어요.'
            )
        ).toBeTruthy()
        expect(screen.queryByText('나는 못 갔다고 남겼어요.')).toBeNull()
        expect(
            screen.queryByRole('button', { name: '같이 먹은 밥 인증 올리기' })
        ).toBeNull()
    })

    it('완료되지 않은 밥약에는 버튼이 없다', async () => {
        renderWith({ ...done, completion: 'NOT_COMPLETED' })
        await waitFor(() =>
            expect(
                screen.queryByRole('button', {
                    name: '같이 먹은 밥 인증 올리기'
                })
            ).toBeNull()
        )
    })

    it('사진을 고른 뒤 준비하는 동안 버튼을 막는다', async () => {
        renderWith(done)
        const file = new File(['x'], 'bob.jpg', { type: 'image/jpeg' })
        fireEvent.change(screen.getByTestId('meeting-post-input'), {
            target: { files: [file] }
        })
        const busy = screen.getByRole('button', { name: '올릴 준비 중…' })
        expect((busy as HTMLButtonElement).disabled).toBe(true)
        expect(busy.getAttribute('aria-busy')).toBe('true')
        await screen.findByText('올리기 화면')
    })
})
