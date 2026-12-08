import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, AxiosHeaders } from 'axios'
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

describe('밥약 취소·빠지기 버튼(#331)', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('서버가 허락한 버튼만 보인다', () => {
        renderWith({ ...base, canCancel: true, canLeave: false })
        expect(
            screen.getAllByRole('button', { name: '밥약 취소하기' })
        ).toHaveLength(1)
        expect(screen.queryByText('밥약에서 빠지기')).toBeNull()
        cleanup()
        renderWith({ ...base, canCancel: false, canLeave: false })
        expect(screen.queryByText('밥약 취소하기')).toBeNull()
    })

    it('확인 창에서 누르면 취소하고 결과를 알린다', async () => {
        api.cancelMeeting.mockResolvedValue('CANCELLED')
        const onDone = renderWith({ ...base, canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약 취소하기' })[0]
        )
        expect(screen.getByText('밥약을 취소할까요?')).toBeTruthy()
        fireEvent.click(confirmButton('밥약 취소하기'))
        await waitFor(() => expect(onDone).toHaveBeenCalledWith('CANCELLED'))
        expect(api.cancelMeeting).toHaveBeenCalledTimes(1)
        expect(api.cancelMeeting.mock.calls[0][0]).toMatchObject({
            detailPath: '/meetings/5'
        })
    })

    it('빠지기는 빠지기 API를 부른다', async () => {
        api.leaveMeeting.mockResolvedValue('LEFT_AND_CANCELLED')
        const onDone = renderWith({ ...base, canLeave: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약에서 빠지기' })[0]
        )
        expect(screen.getByText('밥약에서 빠질까요?')).toBeTruthy()
        fireEvent.click(confirmButton('밥약에서 빠지기'))
        await waitFor(() =>
            expect(onDone).toHaveBeenCalledWith('LEFT_AND_CANCELLED')
        )
        expect(api.cancelMeeting).not.toHaveBeenCalled()
    })

    it('거절 사유(409)는 서버 문구를 그대로 보인다', async () => {
        const res = {
            status: 409,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: {
                code: 'HTTP_409',
                message: '이미 지난 약속은 취소하거나 빠질 수 없어요.'
            }
        }
        api.cancelMeeting.mockRejectedValue(
            new AxiosError('409', 'ERR_BAD_REQUEST', undefined, undefined, res)
        )
        const onDone = renderWith({ ...base, canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약 취소하기' })[0]
        )
        fireEvent.click(confirmButton('밥약 취소하기'))
        expect((await screen.findByRole('alert')).textContent).toBe(
            '이미 지난 약속은 취소하거나 빠질 수 없어요.'
        )
        expect(onDone).not.toHaveBeenCalled()
    })

    it('아주 빠르게 두 번 눌러도 요청은 한 번', async () => {
        let resolve: (v: string) => void = () => {}
        api.cancelMeeting.mockReturnValue(new Promise(r => (resolve = r)))
        const onDone = renderWith({ ...base, canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약 취소하기' })[0]
        )
        const button = confirmButton('밥약 취소하기')
        fireEvent.click(button)
        fireEvent.click(button)
        resolve('CANCELLED')
        await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
        expect(api.cancelMeeting).toHaveBeenCalledTimes(1)
    })

    it('응답 전에 화면을 떠나면 결과 안내를 부르지 않는다', async () => {
        let resolve: (v: string) => void = () => {}
        api.cancelMeeting.mockReturnValue(new Promise(r => (resolve = r)))
        const onDone = renderWith({ ...base, canCancel: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약 취소하기' })[0]
        )
        fireEvent.click(confirmButton('밥약 취소하기'))
        cleanup()
        resolve('CANCELLED')
        await new Promise(r => setTimeout(r, 50))
        expect(onDone).not.toHaveBeenCalled()
    })

    it('네트워크 오류는 기본 문구', async () => {
        api.leaveMeeting.mockRejectedValue(new Error('offline'))
        renderWith({ ...base, canLeave: true })
        fireEvent.click(
            screen.getAllByRole('button', { name: '밥약에서 빠지기' })[0]
        )
        fireEvent.click(confirmButton('밥약에서 빠지기'))
        expect((await screen.findByRole('alert')).textContent).toBe(
            '밥약에서 빠지지 못했어요. 잠시 후 다시 시도해 주세요.'
        )
    })
})
