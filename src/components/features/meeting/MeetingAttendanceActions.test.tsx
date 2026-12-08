import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ confirmAttendance: vi.fn() }))
vi.mock('@/apis/meeting', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/meeting')
    return { ...actual, ...api }
})

vi.mock('@/apis/friends', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/friends')
    return {
        ...actual,
        getFriendMeals: vi.fn().mockResolvedValue({ data: [] })
    }
})

import { MeetingAttendanceActions } from './MeetingAttendanceActions'
import { formatAttendanceDeadline } from './meetingTime'
import type { MeetingResponse } from '@/apis/meeting'

const people = [
    { userId: 1, name: '민준', attended: false },
    { userId: 2, name: '서연', attended: false },
    { userId: 3, name: '지우', attended: false }
]
const base: MeetingResponse = {
    id: 5,
    participants: people,
    location: '역삼역',
    time: '11월 29일 12:00',
    restaurant: '국밥집',
    isCompleted: true,
    restaurantType: '',
    type: 'ANNOUNCEMENT',
    detailPath: '/meetings/5',
    status: 'CONFIRMED',
    completion: 'COMPLETION_PENDING',
    myAttendance: null,
    canConfirmAttendance: true,
    attendanceDeadline: '2026-11-30T12:00:00+09:00',
    attendedCount: 0
}

function renderWith(meeting: MeetingResponse) {
    const qc = new QueryClient({
        defaultOptions: { mutations: { retry: false } }
    })
    render(
        <QueryClientProvider client={qc}>
            {/* 완료된 밥약은 인증 올리기 버튼(D-01)이 화면 이동을 쓴다 */}
            <MemoryRouter>
                <MeetingAttendanceActions meeting={meeting} />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

const conflict = (message: string) =>
    new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code: 'HTTP_409', message }
    })

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('참석 확인 칸(#345)', () => {
    it('마감 시각을 한국 시각 그대로 읽는다', () => {
        expect(formatAttendanceDeadline('2026-11-30T12:00:00+09:00')).toBe(
            '11월 30일 오후 12:00'
        )
        expect(formatAttendanceDeadline('2026-12-01T00:05:00+09:00')).toBe(
            '12월 1일 오전 12:05'
        )
        expect(formatAttendanceDeadline(undefined)).toBe('')
    })

    it('약속 시각 전, 취소된 약속, 옛 서버에서는 보이지 않는다', () => {
        for (const m of [
            { ...base, completion: 'UPCOMING' as const },
            { ...base, completion: 'CANCELLED' as const },
            { ...base, completion: undefined }
        ]) {
            renderWith(m)
            expect(
                screen.queryByRole('heading', { name: '참석 확인' })
            ).toBeNull()
            cleanup()
        }
    })

    it('참석했어요를 누르면 내 참석만 보내고 눌린 상태가 된다', async () => {
        api.confirmAttendance.mockResolvedValue({
            myAttendance: 'ATTENDED',
            completion: 'COMPLETION_PENDING',
            attendedCount: 1
        })
        renderWith(base)
        expect(
            screen.getByText(/11월 30일 오후 12:00까지 남길 수 있어요/)
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '참석했어요' }))
        await waitFor(() =>
            expect(
                screen
                    .getByRole('button', { name: '참석했어요' })
                    .getAttribute('aria-pressed')
            ).toBe('true')
        )
        expect(api.confirmAttendance).toHaveBeenCalledTimes(1)
        expect(api.confirmAttendance.mock.calls[0][1]).toBe(true)
        expect(screen.getByText(/참석 확인 1\/3명/)).toBeTruthy()
        expect(screen.getByText(/마감 전까지 다시 고를 수 있어요/)).toBeTruthy()
    })

    it('두 번째 사람이 확인해 완료되면 완료 문구가 나온다', async () => {
        api.confirmAttendance.mockResolvedValue({
            myAttendance: 'ATTENDED',
            completion: 'COMPLETED',
            attendedCount: 2
        })
        renderWith({ ...base, attendedCount: 1 })
        fireEvent.click(screen.getByRole('button', { name: '참석했어요' }))
        await waitFor(() =>
            expect(
                screen.getByText('함께 먹은 밥약으로 기록됐어요.')
            ).toBeTruthy()
        )
    })

    it('아주 빠른 두 번 누름도 요청 한 번', async () => {
        let resolve: (v: unknown) => void = () => {}
        api.confirmAttendance.mockReturnValue(new Promise(r => (resolve = r)))
        renderWith(base)
        const btn = screen.getByRole('button', { name: '못 갔어요' })
        fireEvent.click(btn)
        fireEvent.click(btn)
        resolve({
            myAttendance: 'ABSENT',
            completion: 'COMPLETION_PENDING',
            attendedCount: 0
        })
        await waitFor(() =>
            expect(btn.getAttribute('aria-pressed')).toBe('true')
        )
        expect(api.confirmAttendance).toHaveBeenCalledTimes(1)
    })

    it('기간이 지나 거절되면 서버 문구를 보인다', async () => {
        api.confirmAttendance.mockRejectedValue(
            conflict('참석 확인 기간(약속 뒤 24시간)이 지났어요.')
        )
        renderWith(base)
        fireEvent.click(screen.getByRole('button', { name: '참석했어요' }))
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe(
                '참석 확인 기간(약속 뒤 24시간)이 지났어요.'
            )
        )
    })

    it('기간이 지나면 버튼 없이 결과와 내 기록만 보인다', () => {
        renderWith({
            ...base,
            completion: 'NOT_COMPLETED',
            canConfirmAttendance: false,
            myAttendance: 'ATTENDED',
            attendedCount: 1
        })
        expect(screen.queryByRole('button', { name: '참석했어요' })).toBeNull()
        expect(screen.getByText(/완료되지 않았어요/)).toBeTruthy()
        expect(screen.getByText('나는 참석했다고 남겼어요.')).toBeTruthy()
    })
})
