import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
    getMyInquiries: vi.fn(),
    getInquiry: vi.fn()
}))
// 시험 설정에는 svgr 이 없어 그림 컴포넌트를 빈 svg 로 바꾼다(빈 화면 EmptyState 그림)
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [key, () => <svg />])
    )
})
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/inquiry', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('@/apis/inquiry')),
    ...api
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() })
}))

import { InquiryDetailPage } from './InquiryDetailPage'
import { InquiryListPage } from './InquiryListPage'
import { apiError, renderAt } from './supportTestUtils'

const summary = (id: number, status: 'RECEIVED' | 'ANSWERED') => ({
    id,
    category: 'BUG',
    title: `문의 ${id}`,
    status,
    createdAt: '2026-11-29T12:00:00',
    answeredAt: status === 'ANSWERED' ? '2026-11-29T15:00:00' : null
})
const pageOf = (content: unknown[], last = true, number = 0) => ({
    data: { content, last, number, totalElements: content.length }
})
const detail = {
    ...summary(3, 'ANSWERED'),
    content: '사진이 안 올라가요.\n두 번째 줄',
    replyEmail: null,
    appVersion: '1.0.0',
    answer: '고쳤어요. 다시 해 보세요.'
}

const routes = [
    { path: '/settings/inquiries', element: <InquiryListPage /> },
    { path: '/settings/inquiries/:id', element: <InquiryDetailPage /> },
    { path: '/settings/inquiries/new', element: <p>문의하기 화면</p> }
]

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('내 문의 내역(C-SUP1)', () => {
    it('상태를 글자(접수됨·답변 완료)로 보이고 누르면 상세로 간다', async () => {
        api.getMyInquiries.mockResolvedValue(
            pageOf([summary(3, 'ANSWERED'), summary(2, 'RECEIVED')])
        )
        api.getInquiry.mockResolvedValue({ data: detail })
        renderAt('/settings/inquiries', routes)
        const link = await screen.findByRole('link', { name: /문의 3/ })
        expect(link.textContent).toContain('답변 완료')
        expect(link.textContent).toContain('오류 신고')
        expect(
            screen.getByRole('link', { name: /문의 2/ }).textContent
        ).toContain('접수됨')
        fireEvent.click(link)
        expect(
            await screen.findByText('고쳤어요. 다시 해 보세요.')
        ).toBeTruthy()
        expect(api.getInquiry).toHaveBeenCalledWith(3)
        expect(screen.getByText('앱에서만 확인')).toBeTruthy()
    })

    it('다음 쪽이 있으면 더 보기로 이어 받는다', async () => {
        api.getMyInquiries
            .mockResolvedValueOnce(pageOf([summary(5, 'RECEIVED')], false, 0))
            .mockResolvedValueOnce(pageOf([summary(4, 'RECEIVED')], true, 1))
        renderAt('/settings/inquiries', routes)
        fireEvent.click(await screen.findByRole('button', { name: '더 보기' }))
        expect(await screen.findByRole('link', { name: /문의 4/ })).toBeTruthy()
        expect(api.getMyInquiries).toHaveBeenLastCalledWith(1)
        expect(screen.queryByRole('button', { name: '더 보기' })).toBeNull()
    })

    it('비었으면 빈 문구와 문의하기, 오류면 다시 불러오기', async () => {
        api.getMyInquiries.mockResolvedValueOnce(pageOf([]))
        renderAt('/settings/inquiries', routes)
        expect(await screen.findByText('아직 보낸 문의가 없어요')).toBeTruthy()
        expect(screen.getByRole('link', { name: '문의하기' })).toBeTruthy()
        cleanup()
        api.getMyInquiries
            .mockRejectedValueOnce(new Error('x'))
            .mockResolvedValueOnce(pageOf([summary(1, 'RECEIVED')]))
        renderAt('/settings/inquiries', routes)
        expect((await screen.findByRole('alert')).textContent).toBe(
            '문의 내역을 불러오지 못했어요.'
        )
        fireEvent.click(screen.getByRole('button', { name: '다시 불러오기' }))
        expect(await screen.findByRole('link', { name: /문의 1/ })).toBeTruthy()
    })

    it('답변 전이면 준비 중 안내, 남의 문의(404)면 찾을 수 없다고 한다', async () => {
        api.getInquiry.mockResolvedValueOnce({
            data: {
                ...detail,
                status: 'RECEIVED',
                answer: null,
                answeredAt: null,
                replyEmail: 'me@example.com'
            }
        })
        renderAt('/settings/inquiries/3', routes)
        expect(await screen.findByText(/답변을 준비하고 있어요/)).toBeTruthy()
        expect(screen.getByText('접수됨')).toBeTruthy()
        expect(screen.getByText('me@example.com')).toBeTruthy()
        cleanup()
        api.getInquiry.mockRejectedValueOnce(apiError(404, 'INQUIRY_NOT_FOUND'))
        renderAt('/settings/inquiries/99', routes)
        expect((await screen.findByRole('alert')).textContent).toBe(
            '문의를 찾을 수 없어요.'
        )
        expect(api.getInquiry).toHaveBeenCalledTimes(2)
    })

    it('보낸 뒤 안내는 한 번 보이고, 기록의 state 를 비워 새로고침·뒤로 때 다시 안 뜬다', async () => {
        api.getMyInquiries.mockResolvedValue(pageOf([summary(1, 'RECEIVED')]))
        function StateProbe() {
            return <p>state:{JSON.stringify(useLocation().state)}</p>
        }
        renderAt(
            {
                pathname: '/settings/inquiries',
                state: { notice: '문의를 보냈어요.' }
            },
            [
                {
                    path: '/settings/inquiries',
                    element: (
                        <>
                            <InquiryListPage />
                            <StateProbe />
                        </>
                    )
                }
            ]
        )
        expect(await screen.findByText('state:null')).toBeTruthy()
        // state 를 비운 뒤에도 이번 화면에는 안내가 남는다
        expect(screen.getByRole('status').textContent).toBe('문의를 보냈어요.')
        await waitFor(() =>
            expect(screen.getByRole('link', { name: /문의 1/ })).toBeTruthy()
        )
    })
})
