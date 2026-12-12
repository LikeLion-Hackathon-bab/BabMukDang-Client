// 관리자 정지 이의 제기 목록·처리(C-UX14)
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

const getAdminMe = vi.fn()
const getSuspensionAppeals = vi.fn()
const decideSuspensionAppeal = vi.fn()
vi.mock('@/apis/admin', () => ({
    getAdminMe: () => getAdminMe(),
    getAdminReport: vi.fn(),
    getAdminReports: vi.fn(),
    getAuditLogs: vi.fn(),
    resolveReport: vi.fn(),
    setMemberStatus: vi.fn(),
    setContentHidden: vi.fn(),
    getSuspensionAppeals: (s: string, p: number, z: number) =>
        getSuspensionAppeals(s, p, z),
    decideSuspensionAppeal: (id: number, body: unknown) =>
        decideSuspensionAppeal(id, body)
}))
// 빈 화면 그림(data: 주소 svg)은 jsdom 이 그리지 못한다. 문구만 본다
vi.mock('@/components/shared/EmptyState', () => ({
    EmptyState: ({ title }: { title: string }) => <p>{title}</p>
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))
// jsdom 에는 popover 가 없어 확인 창을 단순한 div 로 바꾼다
vi.mock('@/components/shared/SheetDialog', () => ({
    ConfirmDialog: ({
        title,
        confirmText,
        onConfirm,
        error,
        children
    }: {
        title: string
        confirmText: string
        onConfirm: () => void
        error: string | null
        children: ReactNode
    }) => (
        <div
            role="dialog"
            aria-label={title}>
            {children}
            {error && <p role="alert">{error}</p>}
            <button
                type="button"
                onClick={onConfirm}>
                {confirmText}
            </button>
        </div>
    )
}))

import { AdminAppealsPage } from './AdminAppealsPage'

const ITEM = {
    appealId: 7,
    memberId: 3,
    username: '이소율',
    memberStatus: 'SUSPENDED',
    reason: '광고 글을 올린 적이 없어요',
    status: 'PENDING',
    createdAt: '2026-12-12T11:00:00',
    suspendedAt: '2026-12-12T10:00:00',
    suspendReason: '같은 광고 반복',
    suspendReportId: 12,
    decisionNote: null,
    decidedBy: null,
    decidedAt: null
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

function renderPage() {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    return render(
        <QueryClientProvider client={cache}>
            <MemoryRouter initialEntries={['/admin/suspension-appeals']}>
                <AdminAppealsPage />
            </MemoryRouter>
        </QueryClientProvider>
    )
}

afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('정지 이의 제기 관리', () => {
    it('대기 목록에 이유·정지 사유·신고 링크가 보이고 정지 유지는 답이 있어야 보낸다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getSuspensionAppeals.mockResolvedValue(page([ITEM]))
        decideSuspensionAppeal.mockResolvedValue({
            data: { ...ITEM, status: 'REJECTED' }
        })
        renderPage()
        expect(
            await screen.findByText('광고 글을 올린 적이 없어요')
        ).toBeTruthy()
        expect(getSuspensionAppeals).toHaveBeenCalledWith('PENDING', 0, 20)
        expect(screen.getByText(/사유: 같은 광고 반복/)).toBeTruthy()
        expect(
            screen.getByRole('link', { name: '신고 #12' }).getAttribute('href')
        ).toBe('/admin/reports/12')

        fireEvent.click(screen.getByRole('button', { name: '정지 유지' }))
        const dialog = screen.getByRole('dialog', {
            name: '정지를 유지할까요?'
        })
        fireEvent.click(
            within(dialog).getByRole('button', { name: '유지하기' })
        )
        expect(decideSuspensionAppeal).not.toHaveBeenCalled()
        fireEvent.change(
            within(dialog).getByLabelText('회원에게 보일 답(꼭 적어 주세요)'),
            {
                target: { value: '대화 기록을 다시 확인했어요' }
            }
        )
        fireEvent.click(
            within(dialog).getByRole('button', { name: '유지하기' })
        )
        await waitFor(() =>
            expect(decideSuspensionAppeal).toHaveBeenCalledWith(7, {
                accept: false,
                note: '대화 기록을 다시 확인했어요'
            })
        )
    })

    it('받아들이면 답 없이도 정지를 푼다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getSuspensionAppeals.mockResolvedValue(page([ITEM]))
        decideSuspensionAppeal.mockResolvedValue({
            data: { ...ITEM, status: 'ACCEPTED', memberStatus: 'ACTIVE' }
        })
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '받아들이고 정지 풀기' })
        )
        const dialog = screen.getByRole('dialog', {
            name: '이의 제기를 받아들일까요?'
        })
        fireEvent.click(
            within(dialog).getByRole('button', { name: '정지 풀기' })
        )
        await waitFor(() =>
            expect(decideSuspensionAppeal).toHaveBeenCalledWith(7, {
                accept: true,
                note: undefined
            })
        )
    })

    it('다른 관리자가 먼저 처리했으면 알린다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getSuspensionAppeals.mockResolvedValue(page([ITEM]))
        const { AxiosError } = await import('axios')
        decideSuspensionAppeal.mockRejectedValue(
            new AxiosError('x', undefined, undefined, undefined, {
                status: 409,
                data: { code: 'APPEAL_ALREADY_DECIDED' }
            } as never)
        )
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '받아들이고 정지 풀기' })
        )
        const dialog = screen.getByRole('dialog', {
            name: '이의 제기를 받아들일까요?'
        })
        fireEvent.click(
            within(dialog).getByRole('button', { name: '정지 풀기' })
        )
        expect(
            (await within(dialog).findByRole('alert')).textContent
        ).toContain('다른 관리자가 먼저 처리했어요')
    })

    it('처리한 탭에는 결과와 답만 보인다', async () => {
        getAdminMe.mockResolvedValue({ data: 1 })
        getSuspensionAppeals.mockResolvedValue(page([]))
        renderPage()
        expect(
            await screen.findByText('처리할 이의 제기가 없어요.')
        ).toBeTruthy()
        getSuspensionAppeals.mockResolvedValue(
            page([
                {
                    ...ITEM,
                    status: 'REJECTED',
                    decisionNote: '유지',
                    decidedAt: '2026-12-12T12:00:00'
                }
            ])
        )
        fireEvent.click(screen.getByRole('tab', { name: '유지' }))
        expect(await screen.findByText(/· 답: 유지/)).toBeTruthy()
        expect(screen.queryByRole('button', { name: '정지 유지' })).toBeNull()
    })
})
