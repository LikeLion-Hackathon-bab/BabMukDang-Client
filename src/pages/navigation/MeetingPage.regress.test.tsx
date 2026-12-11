// D-02: 약속 시각이 지나 참석 확인이 필요한 밥약이 기본(예정) 탭 맨 위 묶음으로 보인다.
import {
    cleanup,
    fireEvent,
    render,
    screen,
    within
} from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { MeetingResponse } from '@/apis/meeting'

const m = (
    id: number,
    restaurant: string,
    over: Partial<MeetingResponse> = {}
): MeetingResponse => ({
    id,
    participants: [{ userId: 1, name: '민준' }],
    location: '역삼역',
    time: '12월 4일 12:00',
    restaurant,
    isCompleted: false,
    restaurantType: '',
    type: 'ANNOUNCEMENT',
    completion: 'UPCOMING',
    myAttendance: null,
    canConfirmAttendance: false,
    ...over
})
const data = vi.hoisted(() => ({
    list: [] as MeetingResponse[] | undefined,
    error: null as Error | null,
    refetch: () => {}
}))

vi.mock('@/query/meetingQuery', () => ({
    useGetMeetings: () => ({
        data: data.list,
        isLoading: false,
        error: data.error,
        refetch: data.refetch
    })
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        resetHeader: () => {},
        hideHeader: () => {},
        updateHeader: () => {}
    })
}))
vi.mock('@tanstack/react-query', () => ({
    useQuery: () => ({
        data: undefined,
        isLoading: false,
        isError: false,
        error: null,
        refetch: vi.fn()
    })
}))
vi.mock('@/components', () => ({
    FilterList: ({
        filterList,
        setActiveFilter
    }: {
        filterList: { key: string; label: string }[]
        setActiveFilter: (f: { key: string; label: string }) => void
    }) => (
        <div>
            {filterList.map(f => (
                <button
                    key={f.key}
                    onClick={() => setActiveFilter(f)}>
                    {f.label}
                </button>
            ))}
        </div>
    ),
    MeetingCard: ({
        meeting,
        onClick
    }: {
        meeting: MeetingResponse
        onClick: () => void
    }) => <button onClick={onClick}>{meeting.restaurant}</button>,
    MeetingHeader: () => null
}))

vi.mock('@/components/features/meeting', async () => ({
    MeetingDetailView: ({ meeting }: { meeting: MeetingResponse }) => (
        <p>상세 {meeting.restaurant}</p>
    ),
    MeetingEmptyView: ({ title }: { title: string }) => <p>{title}</p>,
    upcomingMeeting: (await import('@/components/features/meeting/meetingTime'))
        .upcomingMeeting
}))

import { MeetingPage } from './MeetingPage'

function Search() {
    return <output data-testid="search">{useLocation().search}</output>
}

afterEach(() => {
    cleanup()
    data.error = null
    data.refetch = () => {}
})

describe('MeetingPage 참석 확인 묶음(D-02)', () => {
    it('예정 탭 맨 위에 참석 확인이 필요한 밥약이 보이고, 지난 탭에도 남는다', () => {
        data.list = [
            m(3, '다음 주 초밥'),
            m(2, '어제 국밥', {
                isCompleted: true,
                completion: 'COMPLETION_PENDING',
                canConfirmAttendance: true
            }),
            m(1, '지난달 라멘', {
                isCompleted: true,
                completion: 'COMPLETED',
                myAttendance: 'ATTENDED'
            })
        ]
        render(
            <MemoryRouter>
                <MeetingPage />
            </MemoryRouter>
        )
        const group = screen.getByRole('region', {
            name: '참석 확인이 필요해요'
        })
        expect(within(group).getByText('어제 국밥')).toBeTruthy()
        expect(screen.getByText('다음 주 초밥')).toBeTruthy()
        expect(screen.queryByText('지난달 라멘')).toBeNull()

        fireEvent.click(screen.getByText('지난 밥약'))
        expect(
            screen.queryByRole('region', { name: '참석 확인이 필요해요' })
        ).toBeNull()
        expect(screen.getByText('어제 국밥')).toBeTruthy()
        expect(screen.getByText('지난달 라멘')).toBeTruthy()
    })

    it('이미 남겼으면 묶음이 없다', () => {
        data.list = [
            m(2, '어제 국밥', {
                isCompleted: true,
                completion: 'COMPLETION_PENDING',
                canConfirmAttendance: true,
                myAttendance: 'ATTENDED'
            })
        ]
        render(
            <MemoryRouter>
                <MeetingPage />
            </MemoryRouter>
        )
        expect(screen.queryByText('참석 확인이 필요해요')).toBeNull()
        expect(screen.getByText('예정된 밥약이 없어요')).toBeTruthy()
    })

    // 묶음 카드도 목록 카드처럼 주소(?detail=)로 상세를 연다(DS-15)
    it('묶음 카드를 누르면 주소에 상세가 남고 상세가 열린다', () => {
        data.list = [
            m(2, '어제 국밥', {
                isCompleted: true,
                completion: 'COMPLETION_PENDING',
                canConfirmAttendance: true
            })
        ]
        render(
            <MemoryRouter initialEntries={['/meeting']}>
                <MeetingPage />
                <Search />
            </MemoryRouter>
        )
        const group = screen.getByRole('region', {
            name: '참석 확인이 필요해요'
        })
        fireEvent.click(within(group).getByText('어제 국밥'))
        expect(screen.getByTestId('search').textContent).toBe(
            '?detail=ANNOUNCEMENT%3A2'
        )
        expect(screen.getByText('상세 어제 국밥')).toBeTruthy()
    })
})

// v04: 목록을 못 받으면 화면 전체가 버튼 하나로 바뀌어 제목과 분류 탭까지 사라졌다
describe('MeetingPage 목록 불러오기 실패(C-UI7)', () => {
    it('제목과 분류 탭은 남고 목록 자리에만 다시 불러오기가 보인다', () => {
        const refetch = vi.fn()
        data.list = undefined
        data.error = new Error('network')
        data.refetch = refetch
        render(
            <MemoryRouter>
                <MeetingPage />
            </MemoryRouter>
        )
        expect(screen.getByRole('heading', { name: '내 밥약' })).toBeTruthy()
        expect(screen.getByText('지난 밥약')).toBeTruthy()
        expect(screen.getByRole('alert').textContent).toBe(
            '밥약을 불러오지 못했어요.'
        )
        // 빈 상태 문구로 보이지 않는다
        expect(screen.queryByText('아직 확정된 밥약이 없어요')).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
        expect(refetch).toHaveBeenCalledTimes(1)
    })

    it('전에 받은 목록이 있으면 새로 받기에 실패해도 목록을 그대로 보이고, 최신이 아닐 수 있다고 알린다', () => {
        const refetch = vi.fn()
        data.list = [m(3, '다음 주 초밥')]
        data.error = new Error('network')
        data.refetch = refetch
        render(
            <MemoryRouter>
                <MeetingPage />
            </MemoryRouter>
        )
        expect(screen.getByText('다음 주 초밥')).toBeTruthy()
        expect(screen.getByRole('alert').textContent).toBe(
            '밥약을 새로 불러오지 못했어요. 아래 목록은 최신이 아닐 수 있어요.'
        )
        fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
        expect(refetch).toHaveBeenCalledTimes(1)
    })

    it('새로 받기에 성공하면 알림이 없다', () => {
        data.list = [m(3, '다음 주 초밥')]
        render(
            <MemoryRouter>
                <MeetingPage />
            </MemoryRouter>
        )
        expect(screen.getByText('다음 주 초밥')).toBeTruthy()
        expect(screen.queryByRole('alert')).toBeNull()
    })
})

// C-GP1: 확정·전날·1시간 전·취소·빠짐 알림은 /meeting?type=…&id=… 로 온다(Spring MeetingDirectory).
// 예전에는 이 값을 읽지 않아 목록만 열렸다. 그 밥약 상세가 열리고 주소는 상세 주소로 바뀐다
describe('MeetingPage 알림 주소로 상세 열기(C-GP1)', () => {
    it('type·id 로 온 밥약의 상세를 열고 주소를 ?detail= 로 바꾼다', () => {
        data.list = [m(7, '공릉 국밥'), m(8, '다른 식당')]
        render(
            <MemoryRouter initialEntries={['/meeting?type=ANNOUNCEMENT&id=7']}>
                <MeetingPage />
                <Search />
            </MemoryRouter>
        )
        expect(screen.getByText('상세 공릉 국밥')).toBeTruthy()
        expect(screen.getByTestId('search').textContent).toBe(
            '?detail=ANNOUNCEMENT%3A7'
        )
    })

    it('목록에 없는 밥약이면 목록으로 돌아가 이유를 알린다', () => {
        data.list = [m(8, '다른 식당')]
        render(
            <MemoryRouter initialEntries={['/meeting?type=INVITATION&id=7']}>
                <MeetingPage />
                <Search />
            </MemoryRouter>
        )
        expect(screen.getByTestId('search').textContent).toBe('')
        expect(
            screen.getByText(
                '이 밥약은 목록에 없어요. 취소됐거나 빠졌을 수 있어요.'
            )
        ).toBeTruthy()
    })
})
