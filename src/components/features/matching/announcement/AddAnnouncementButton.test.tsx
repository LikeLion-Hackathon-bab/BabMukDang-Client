import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError, type AxiosResponse } from 'axios'
import type { Post } from '@/apis/dto'

const refetch = vi.fn()
let fail: unknown = null
vi.mock('@/query', () => ({
    useGetAnnouncements: () => ({ refetch }),
    useCloseAnnouncement: () => ({ mutate: vi.fn() }),
    usePostAnnouncement: (_ok: () => void, onError: (e: unknown) => void) => ({
        mutate: () => onError(fail),
        isPending: false
    })
}))
vi.mock('@/components', () => ({ MutalButtonSmall: () => null }))
vi.mock('./announcementForm', () => ({ announcementFormProblem: () => '' }))

import { AddAnnouncementButton } from './AnnouncementButton'

const httpError = (status: number, message: string) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data: { code: `HTTP_${status}`, message }
    } as AxiosResponse)

const draft: Post = {
    location: '잠실역',
    message: '잠실',
    targetCount: 2,
    meetingAt: '2099-12-01T11:00',
    approvalRequired: false
} as Post

beforeEach(() => refetch.mockClear())
afterEach(cleanup)

describe('공고 올리기 실패 안내(TimeToEat#461)', () => {
    it('모집 중인 공고가 이미 있으면 시트에 안내를 넘기고 목록을 다시 불러온다', () => {
        fail = httpError(409, '모집 중인 공고가 이미 있습니다.')
        const onAlreadyOpen = vi.fn()
        render(
            <AddAnnouncementButton
                announcementAddData={draft}
                onAlreadyOpen={onAlreadyOpen}
            />
        )
        fireEvent.click(screen.getByRole('button', { name: '공고 업로드하기' }))
        expect(onAlreadyOpen).toHaveBeenCalledWith(
            '모집 중인 공고가 이미 있어요.\n마감하면 새로 올릴 수 있어요.'
        )
        expect(refetch).toHaveBeenCalled()
        expect(screen.getByRole('alert').textContent).toContain(
            '모집 중인 공고가 이미 있어요.'
        )
    })

    it('표에 있는 다른 사유는 그 문구를 바로 보여 준다', () => {
        fail = httpError(
            400,
            '만날 시간이 이미 지났어요. 시간을 다시 골라 주세요.'
        )
        render(<AddAnnouncementButton announcementAddData={draft} />)
        fireEvent.click(screen.getByRole('button', { name: '공고 업로드하기' }))
        expect(screen.getByRole('alert').textContent).toBe(
            '만날 시간이 이미 지났어요. 시간을 다시 골라 주세요.'
        )
        expect(refetch).not.toHaveBeenCalled()
    })

    it('모르는 409는 예전처럼 입력 확인 안내를 보여 준다', () => {
        fail = httpError(409, '잘못된 요청입니다.')
        render(<AddAnnouncementButton announcementAddData={draft} />)
        fireEvent.click(screen.getByRole('button', { name: '공고 업로드하기' }))
        expect(screen.getByRole('alert').textContent).toContain(
            '입력한 내용을 확인해 주세요'
        )
    })
})
