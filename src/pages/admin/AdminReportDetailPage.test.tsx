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
import { AxiosError, type AxiosResponse } from 'axios'
import { useState, type ReactNode } from 'react'

const getAdminMe = vi.fn()
const getAdminReport = vi.fn()
const resolveReport = vi.fn()
vi.mock('@/apis/admin', () => ({
    getAdminMe: () => getAdminMe(),
    getAdminReport: (id: number) => getAdminReport(id),
    getAdminReports: vi.fn(),
    getAuditLogs: vi.fn(),
    resolveReport: (id: number, body: unknown) => resolveReport(id, body),
    setMemberStatus: vi.fn(),
    setContentHidden: vi.fn()
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { ReportDetail } from './AdminReportDetailPage'
import { AdminReportsPage } from './AdminReportsPage'

function Providers({ children }: { children: ReactNode }) {
    const [cache] = useState(
        () =>
            new QueryClient({
                defaultOptions: {
                    queries: { retry: false },
                    mutations: { retry: false }
                }
            })
    )
    return (
        <QueryClientProvider client={cache}>
            <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
    )
}

// 창 안의 확인 버튼은 같은 이름의 여는 버튼 뒤에 있다
const lastButton = (name: string) => {
    const all = screen.getAllByRole('button', { name })
    return all[all.length - 1]
}

const apiError = (status: number, code: string) =>
    new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        data: { code, message: '' }
    } as AxiosResponse)

const detail = (over: Record<string, unknown> = {}) => ({
    code: 200,
    message: '',
    data: {
        reportId: 12,
        reporterId: 2,
        targetType: 'COMMENT',
        targetId: 40,
        reason: 'ABUSE',
        detail: '욕을 했어요',
        status: 'RECEIVED',
        version: 3,
        resolutionNote: null,
        resolvedById: null,
        createdAt: '2026-11-29T10:00:00',
        resolvedAt: null,
        sameTargetCount: 2,
        target: {
            exists: true,
            text: '나쁜 말',
            imageUrl: null,
            hidden: false,
            articleId: 5
        },
        targetMember: {
            memberId: 7,
            username: '박지윤',
            status: 'ACTIVE',
            role: 'ROLE_USER'
        },
        history: [],
        ...over
    }
})

describe('관리자 신고 상세', () => {
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('다른 관리자가 먼저 처리했으면(409) 안내하고 새로 받는다', async () => {
        getAdminReport.mockResolvedValueOnce(detail()).mockResolvedValue(
            detail({
                status: 'ACTIONED',
                version: 4,
                resolvedAt: '2026-11-29T11:00:00',
                resolutionNote: '먼저 숨김'
            })
        )
        resolveReport.mockRejectedValue(apiError(409, 'REPORT_CONFLICT'))
        render(
            <Providers>
                <ReportDetail reportId={12} />
            </Providers>
        )

        fireEvent.click(await screen.findByRole('button', { name: '숨기기' }))
        // 숨기기는 사유가 있어야 보낸다
        fireEvent.click(lastButton('숨기기'))
        expect(screen.getByRole('alert').textContent).toBe(
            '처리 사유를 적어 주세요.'
        )
        expect(resolveReport).not.toHaveBeenCalled()

        fireEvent.change(screen.getByLabelText(/처리 사유/), {
            target: { value: '욕설' }
        })
        fireEvent.click(lastButton('숨기기'))
        await waitFor(() =>
            expect(resolveReport).toHaveBeenCalledWith(12, {
                action: 'HIDE_CONTENT',
                note: '욕설',
                version: 3
            })
        )
        expect((await screen.findByRole('alert')).textContent).toBe(
            '다른 관리자가 먼저 처리했어요. 새로 고칠게요.'
        )
        expect(screen.queryByRole('dialog')).toBeNull()
        await waitFor(() => expect(getAdminReport).toHaveBeenCalledTimes(2))
        expect(await screen.findByText('처리 완료: 조치함')).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '문제 없음(기각)' })
        ).toBeNull()
    })

    it('기각도 사유를 적어야 보내고, 정지된 회원에게 정지 해제를 보인다', async () => {
        getAdminReport.mockResolvedValue(
            detail({
                targetType: 'POST',
                targetMember: {
                    memberId: 7,
                    username: '박지윤',
                    status: 'SUSPENDED',
                    role: 'ROLE_USER'
                }
            })
        )
        resolveReport.mockResolvedValue(detail({ status: 'DISMISSED' }))
        render(
            <Providers>
                <ReportDetail reportId={12} />
            </Providers>
        )
        expect(
            await screen.findByRole('button', { name: '정지 해제' })
        ).toBeTruthy()
        // 공고는 숨기기 대상이 아니다
        expect(screen.queryByRole('button', { name: '숨기기' })).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '문제 없음(기각)' }))
        fireEvent.click(screen.getByRole('button', { name: '문제 없음' }))
        expect(screen.getByRole('alert').textContent).toBe(
            '처리 사유를 적어 주세요.'
        )
        expect(resolveReport).not.toHaveBeenCalled()
        fireEvent.change(screen.getByLabelText(/처리 사유/), {
            target: { value: '광고 아님' }
        })
        fireEvent.click(screen.getByRole('button', { name: '문제 없음' }))
        await waitFor(() =>
            expect(resolveReport).toHaveBeenCalledWith(12, {
                action: 'DISMISS',
                note: '광고 아님',
                version: 3
            })
        )
    })

    it('관리자가 아니면(403) 화면 대신 안내를 보인다', async () => {
        getAdminMe.mockRejectedValue(apiError(403, 'ADMIN_ONLY'))
        render(
            <Providers>
                <AdminReportsPage />
            </Providers>
        )
        expect((await screen.findByRole('alert')).textContent).toBe(
            '관리자만 볼 수 있어요.'
        )
    })
})
