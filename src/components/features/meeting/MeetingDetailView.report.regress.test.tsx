// E-06: 밥약에서 만난 사람(공고로 만난 낯선 사람 포함)을 상세에서 신고·차단할 수 있다.
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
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
import { memberTag } from '@/lib/memberTag'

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

function draw(target: MeetingResponse = meeting) {
    const qc = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    render(
        <QueryClientProvider client={qc}>
            <MemoryRouter>
                <MeetingDetailView
                    meeting={target}
                    isLoading={false}
                    isError={false}
                    onRetry={vi.fn()}
                />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

describe('밥약 상세에서 함께한 사람 신고·차단(E-06)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('나에게는 메뉴가 없고, 다른 사람은 밥약 사유로 신고한다', async () => {
        api.createReport.mockResolvedValue({ data: {} })
        draw()
        expect(
            screen.queryByRole('button', { name: '김민준님 더보기' })
        ).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '이서연님 더보기' }))
        fireEvent.click(screen.getByRole('menuitem', { name: '신고하기' }))
        expect(
            screen.getByRole('dialog', { name: '함께한 사람 신고하기' })
        ).toBeTruthy()
        fireEvent.click(screen.getByLabelText('약속에 나오지 않았어요(노쇼)'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() =>
            expect(api.createReport).toHaveBeenCalledWith({
                targetType: 'MEMBER',
                targetId: 2,
                reason: 'NO_SHOW',
                detail: undefined
            })
        )
    })

    it('차단은 확인 창을 거친다', async () => {
        api.blockMember.mockResolvedValue(undefined)
        draw()
        fireEvent.click(screen.getByRole('button', { name: '이서연님 더보기' }))
        fireEvent.click(
            screen.getByRole('menuitem', { name: '이서연님 차단하기' })
        )
        expect(api.blockMember).not.toHaveBeenCalled()
        expect(screen.getByText('이서연님을 차단할까요?')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '차단하기' }))
        await waitFor(() => expect(api.blockMember).toHaveBeenCalledWith(2))
    })

    it('이름이 같은 사람은 메뉴와 확인 창에 구분 번호를 붙인다', async () => {
        api.blockMember.mockResolvedValue(undefined)
        draw({
            ...meeting,
            participants: [
                { userId: 1, name: '김민준' },
                { userId: 2, name: '이서연' },
                { userId: 4, name: '이서연' }
            ]
        })
        const tagged = `이서연 ${memberTag(4)}`
        fireEvent.click(
            screen.getByRole('button', { name: `${tagged}님 더보기` })
        )
        fireEvent.click(
            screen.getByRole('menuitem', { name: `${tagged}님 차단하기` })
        )
        expect(screen.getByText(`${tagged}님을 차단할까요?`)).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '차단하기' }))
        await waitFor(() => expect(api.blockMember).toHaveBeenCalledWith(4))
    })
})
