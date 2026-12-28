// 관리자 회원 문의 목록·답변(TimeToEat #826, C-QA16)
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const getAdminMe = vi.fn()
const getAdminInquiries = vi.fn()
const getAdminInquiry = vi.fn()
const answerAdminInquiry = vi.fn()
vi.mock('@/apis/admin', () => ({
    INQUIRY_ANSWER_MAX: 2000,
    getAdminMe: () => getAdminMe(),
    getAdminInquiries: (s: string, p: number, z: number) =>
        getAdminInquiries(s, p, z),
    getAdminInquiry: (id: number) => getAdminInquiry(id),
    answerAdminInquiry: (id: number, text: string) =>
        answerAdminInquiry(id, text)
}))
vi.mock('@/components/shared/EmptyState', () => ({
    EmptyState: ({
        title,
        description,
        action
    }: {
        title: string
        description?: string
        action?: { to: string; label: string }
    }) => (
        <div>
            <p>
                {title}
                {description}
            </p>
            {action && <a href={action.to}>{action.label}</a>}
        </div>
    )
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))
const show = vi.fn()
vi.mock('@/store/noticeStore', () => ({
    useNoticeStore: (pick: (s: { show: typeof show }) => unknown) =>
        pick({ show })
}))

import { AdminInquiriesPage } from './AdminInquiriesPage'
import { AdminInquiryDetailPage } from './AdminInquiryDetailPage'

const ITEM = {
    id: 5,
    memberId: 3,
    memberName: '이소율',
    category: 'BUG',
    title: '사진이 안 올라가요',
    status: 'RECEIVED',
    createdAt: '2026-12-26T09:00:00',
    answeredAt: null
}
const DETAIL = {
    ...ITEM,
    content: '사진을 고르면 앱이 멈춰요.',
    replyEmail: 'me@example.com',
    appVersion: '1.4.0',
    answer: null
}

function page(content: unknown[]) {
    return {
        data: {
            content,
            totalElements: content.length,
            number: 0,
            size: 20,
            last: true
        }
    }
}

function renderAt(path: string) {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    return render(
        <QueryClientProvider client={cache}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route
                        path="/admin/inquiries"
                        element={<AdminInquiriesPage />}
                    />
                    <Route
                        path="/admin/inquiries/:id"
                        element={<AdminInquiryDetailPage />}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('관리자 회원 문의', () => {
    it('답변 전 목록을 먼저 보이고 상세로 이어진다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getAdminInquiries.mockResolvedValue(page([ITEM]))
        renderAt('/admin/inquiries')
        const link = await screen.findByRole('link', {
            name: /사진이 안 올라가요/
        })
        expect(getAdminInquiries).toHaveBeenCalledWith('RECEIVED', 0, 20)
        expect(link.getAttribute('href')).toBe('/admin/inquiries/5')
        expect(screen.getByText(/오래된 것부터/)).toBeTruthy()
    })

    it('문의 답변 API 가 없는 옛 서버(404)면 오류 대신 안내를 보인다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getAdminInquiries.mockRejectedValue({
            isAxiosError: true,
            response: { status: 404, data: {} }
        })
        renderAt('/admin/inquiries')
        expect(
            await screen.findByText(/아직 문의 답변을 쓸 수 없어요/)
        ).toBeTruthy()
    })

    it('옛 서버에서 상세 주소를 바로 열어도 같은 안내와 목록 링크를 보인다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getAdminInquiry.mockRejectedValue({
            isAxiosError: true,
            response: { status: 404, data: { code: 'HTTP_404' } }
        })
        renderAt('/admin/inquiries/5')
        expect(
            await screen.findByText(/아직 문의 답변을 쓸 수 없어요/)
        ).toBeTruthy()
        expect(
            screen
                .getByRole('link', { name: '문의 목록으로' })
                .getAttribute('href')
        ).toBe('/admin/inquiries')
        expect(screen.queryByText(/불러오지 못했어요/)).toBeNull()
    })

    it('새 서버가 없는 문의라고 하면 지워졌을 수 있다고 알린다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getAdminInquiry.mockRejectedValue({
            isAxiosError: true,
            response: { status: 404, data: { code: 'INQUIRY_NOT_FOUND' } }
        })
        renderAt('/admin/inquiries/9')
        expect(await screen.findByText(/문의를 찾을 수 없어요/)).toBeTruthy()
        expect(screen.queryByText(/아직 문의 답변을/)).toBeNull()
    })

    it('답을 적어 보내면 저장하고 회원 알림을 안내한다. 빈 답은 막는다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getAdminInquiry.mockResolvedValue({ data: DETAIL })
        answerAdminInquiry.mockResolvedValue({
            data: {
                ...DETAIL,
                status: 'ANSWERED',
                answer: '다음 업데이트에서 고쳐요.',
                answeredAt: '2026-12-26T10:00:00'
            }
        })
        renderAt('/admin/inquiries/5')
        expect(
            await screen.findByText('사진을 고르면 앱이 멈춰요.')
        ).toBeTruthy()
        expect(screen.getByText(/답장 메일 me@example.com/)).toBeTruthy()

        fireEvent.click(screen.getByRole('button', { name: '답변 보내기' }))
        expect((await screen.findByRole('alert')).textContent).toBe(
            '답변은 1자 이상 2000자 이하로 적어 주세요.'
        )
        expect(answerAdminInquiry).not.toHaveBeenCalled()

        fireEvent.change(screen.getByLabelText('답변'), {
            target: { value: '  다음 업데이트에서 고쳐요.  ' }
        })
        fireEvent.click(screen.getByRole('button', { name: '답변 보내기' }))
        await waitFor(() =>
            expect(answerAdminInquiry).toHaveBeenCalledWith(
                5,
                '다음 업데이트에서 고쳐요.'
            )
        )
        await waitFor(() =>
            expect(show).toHaveBeenCalledWith(
                '답변을 보냈어요. 회원에게 알림이 가요.'
            )
        )
        // 저장한 뒤에는 고치기 모드로 바뀌고, 다시 알림이 가지 않는다고 알린다
        expect(
            await screen.findByRole('button', { name: '답변 고치기' })
        ).toBeTruthy()
        expect(screen.getByText(/고쳐도 알림은 다시 가지 않아요/)).toBeTruthy()
    })
})
