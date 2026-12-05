// 그룹 약속 취소·빠지기 정책 회귀 시험(D-12)
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
    cancelMeeting: vi.fn(),
    leaveMeeting: vi.fn()
}))
vi.mock('@/apis/meeting', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/apis/meeting')
    return { ...actual, ...api }
})

// jsdom 은 popover(:popover-open)를 몰라서 확인 창은 열렸을 때만 그리는 대역으로 바꾼다
vi.mock('@/components/modals', async () => {
    const React = await import('react')
    return {
        BaseModal: ({
            open,
            onClose,
            children
        }: {
            open?: boolean
            onClose?: () => void
            children: React.ReactElement<{
                onClose?: () => void
                titleId?: string
            }>
        }) =>
            open
                ? React.createElement(
                      'div',
                      { role: 'dialog' },
                      React.cloneElement(children, { onClose, titleId: 't' })
                  )
                : null
    }
})

import { MeetingCancelActions } from './MeetingCancelActions'
import { cancelCopy } from './meetingCancelCopy'
import type { MeetingResponse } from '@/apis/meeting'

const base: MeetingResponse = {
    id: 5,
    participants: [],
    location: '역삼역',
    time: '12월 1일 13:00',
    restaurant: '국밥집',
    isCompleted: false,
    restaurantType: '',
    type: 'ANNOUNCEMENT',
    detailPath: '/meetings/5',
    status: 'CONFIRMED'
}

function renderWith(meeting: MeetingResponse, onDone = vi.fn()) {
    const qc = new QueryClient({
        defaultOptions: { mutations: { retry: false } }
    })
    render(
        <QueryClientProvider client={qc}>
            <MeetingCancelActions
                meeting={meeting}
                onDone={onDone}
            />
        </QueryClientProvider>
    )
    return onDone
}

// 확인 창 안의 버튼
const confirmButton = (name: string) => {
    const all = screen.getAllByRole('button', { name })
    return all[all.length - 1]
}

// D-12: 3명 이상 약속에서 취소·빠지기가 누구에게 어떤 영향인지 알 수 없었고, 빠지기 창의 '모두 빠지면 취소'가 실제 규칙과 달랐다.
const people = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
        userId: i + 1,
        name: `사람${i + 1}`
    }))

describe('그룹 약속 취소 정책(D-12)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('3명 이상이면 취소 창이 몇 명의 약속이 취소되는지 알린다', () => {
        expect(cancelCopy('cancel', 4).body).toContain(
            '함께하는 3명 모두의 약속이 취소'
        )
        expect(cancelCopy('cancel', 2).body).toBe(
            '함께하는 친구에게 취소 알림이 가요. 취소한 약속은 되돌릴 수 없어요.'
        )
    })

    it('빠지기 창은 나만 빠지고 약속은 남은 사람끼리 간다고 알린다', () => {
        const body = cancelCopy('leave', 3).body
        expect(body).toContain(
            '나만 빠지고 약속은 남은 사람끼리 그대로 진행돼요'
        )
        expect(body).toContain('약속을 만든 사람만 남으면 약속이 취소돼요')
        expect(body).not.toContain('모두 빠지면')
    })

    it('취소 이유를 고르면 함께 보내고, 다시 누르면 고른 것을 푼다', async () => {
        api.cancelMeeting.mockResolvedValue('CANCELLED')
        renderWith({ ...base, participants: people(3), canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '약속 취소하기' })[0]
        )
        expect(screen.getByText(/함께하는 2명 모두의 약속이 취소/)).toBeTruthy()
        const health = screen.getByRole('button', { name: '몸이 좋지 않아요' })
        fireEvent.click(health)
        expect(health.getAttribute('aria-pressed')).toBe('true')
        fireEvent.click(confirmButton('약속 취소하기'))
        await waitFor(() => expect(api.cancelMeeting).toHaveBeenCalledTimes(1))
        expect(api.cancelMeeting.mock.calls[0][1]).toBe('HEALTH')
    })

    it('이유를 안 고르면 이유 없이 취소하고, 빠지기 창에는 이유 고르기가 없다', async () => {
        api.cancelMeeting.mockResolvedValue('CANCELLED')
        renderWith({ ...base, participants: people(3), canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '약속 취소하기' })[0]
        )
        const sched = screen.getByRole('button', {
            name: '갑자기 일정이 생겼어요'
        })
        fireEvent.click(sched)
        fireEvent.click(sched)
        fireEvent.click(confirmButton('약속 취소하기'))
        await waitFor(() => expect(api.cancelMeeting).toHaveBeenCalledTimes(1))
        expect(api.cancelMeeting.mock.calls[0][1]).toBeUndefined()
        cleanup()
        renderWith({ ...base, participants: people(3), canLeave: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '약속에서 빠지기' })[0]
        )
        expect(screen.queryByText(/이유를 고르면/)).toBeNull()
    })
})
