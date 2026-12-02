import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { PostResponse } from '@/apis/dto'
import { AxiosError, type AxiosResponse } from 'axios'

const mutate = vi.fn()
const invalidateQueries = vi.fn()
let failWith: unknown = null
vi.mock('@tanstack/react-query', () => ({
    useQueryClient: () => ({ invalidateQueries })
}))
vi.mock('@/query', () => ({
    useGetAnnouncements: () => ({ refetch: vi.fn() }),
    useCloseAnnouncement: (_ok: () => void, onError: (e: unknown) => void) => ({
        mutate: (id: number) => {
            mutate(id)
            if (failWith) onError(failWith)
        },
        isPending: false
    }),
    usePostAnnouncement: () => ({ mutate: vi.fn(), isPending: false })
}))

// jsdom 은 popover(:popover-open)를 몰라서 확인 창은 열렸을 때만 그리는 대역으로 바꾼다
vi.mock('@/components/modals/BaseModal', async () => {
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

import { CloseAnnouncementButton } from './AnnouncementButton'
import { closeConfirmCopy } from './closeConfirmCopy'

const post = (participants: number, pendingCount = 0) =>
    ({
        postId: 7,
        targetCount: 4,
        participants: Array.from({ length: participants }, (_, i) => ({
            userId: i + 1,
            username: `친구${i + 1}`
        })),
        pendingCount
    }) as unknown as PostResponse

const show = (p: PostResponse) =>
    render(
        <MemoryRouter>
            <CloseAnnouncementButton announcement={p} />
        </MemoryRouter>
    )

afterEach(() => {
    cleanup()
    mutate.mockClear()
    invalidateQueries.mockClear()
    failWith = null
})

describe('인원이 다 차기 전 직접 마감(TimeToEat#478)', () => {
    it('참여자가 없으면 마감 버튼을 막고 취소를 안내한다', () => {
        show(post(0))
        const button = screen.getByRole('button', { name: '지금 마감하기' })
        expect((button as HTMLButtonElement).disabled).toBe(true)
        expect(button.getAttribute('aria-describedby')).toBe(
            'close-announcement-hint'
        )
        expect(screen.getByText(/⋮에서 취소해 주세요/)).toBeTruthy()
    })

    it('한 명이라도 참여했으면 확인창을 거쳐 마감한다', () => {
        show(post(1))
        fireEvent.click(screen.getByRole('button', { name: '지금 마감하기' }))
        expect(mutate).not.toHaveBeenCalled()
        expect(screen.getByText('지금 모집을 마감할까요?')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '마감하기' }))
        expect(mutate).toHaveBeenCalledWith(7)
    })

    it('더 기다리기를 누르면 마감하지 않는다', () => {
        show(post(2))
        fireEvent.click(screen.getByRole('button', { name: '지금 마감하기' }))
        fireEvent.click(screen.getByRole('button', { name: '더 기다리기' }))
        expect(mutate).not.toHaveBeenCalled()
    })

    it('기다리는 신청이 있으면 마감 안내가 간다고 알린다', () => {
        expect(closeConfirmCopy(1, 0)).not.toContain('기다리는 신청')
        expect(closeConfirmCopy(2, 3)).toContain('기다리는 신청 3건')
        expect(closeConfirmCopy(2, 3)).toContain('참여한 친구 2명')
    })

    it('그 사이 참여자가 나가 서버가 막으면 이유를 보여 주고 공고를 다시 불러온다', () => {
        failWith = new AxiosError('fail', '409', undefined, undefined, {
            status: 409,
            data: {
                code: 'HTTP_409',
                message:
                    '참여한 친구가 없어 마감할 수 없어요. 공고를 취소해 주세요.'
            }
        } as AxiosResponse)
        show(post(1))
        fireEvent.click(screen.getByRole('button', { name: '지금 마감하기' }))
        fireEvent.click(screen.getByRole('button', { name: '마감하기' }))
        expect(screen.getByRole('alert').textContent).toContain(
            '⋮에서 공고를 취소해 주세요'
        )
        expect(invalidateQueries).toHaveBeenCalledWith({
            queryKey: ['announcements']
        })
    })
})
