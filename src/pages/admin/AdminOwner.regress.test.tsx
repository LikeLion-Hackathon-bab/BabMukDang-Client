import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'
import { useState, type ReactNode } from 'react'

// C-OW2: 관리자 가게 신청·가게 소식 화면
const getAdminMe = vi.fn()
vi.mock('@/apis/admin', () => ({
    getAdminMe: () => getAdminMe(),
    getAdminReports: vi.fn(),
    getAdminReport: vi.fn(),
    getAuditLogs: vi.fn(),
    resolveReport: vi.fn(),
    setMemberStatus: vi.fn(),
    setContentHidden: vi.fn()
}))
const getOwnerApplications = vi.fn()
const decideOwnerApplication = vi.fn()
const getOwnerNews = vi.fn()
const hideOwnerNews = vi.fn()
const setMerchantSuspended = vi.fn()
const getOwnerCertificate = vi.fn()
vi.mock('@/apis/adminOwner', () => ({
    getOwnerApplications: (...a: unknown[]) => getOwnerApplications(...a),
    decideOwnerApplication: (...a: unknown[]) => decideOwnerApplication(...a),
    getOwnerNews: (...a: unknown[]) => getOwnerNews(...a),
    hideOwnerNews: (...a: unknown[]) => hideOwnerNews(...a),
    setMerchantSuspended: (...a: unknown[]) => setMerchantSuspended(...a),
    getOwnerCertificate: (...a: unknown[]) => getOwnerCertificate(...a)
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { AdminOwnerApplicationsPage } from './AdminOwnerApplicationsPage'
import { AdminOwnerNewsPage } from './AdminOwnerNewsPage'
import { auditActionLabel } from '@/lib/adminCopy'

function Providers({
    children,
    path = '/'
}: {
    children: ReactNode
    path?: string
}) {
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
            <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
        </QueryClientProvider>
    )
}

const ok = <T,>(data: T) => ({ code: 200, message: '', data })
const page = <T,>(content: T[]) =>
    ok({ content, totalElements: content.length, number: 0, last: true })

const lastButton = (name: string) => {
    const all = screen.getAllByRole('button', { name })
    return all[all.length - 1]
}

const merchant = {
    id: 7,
    name: '정문 김밥',
    address: '서울 어딘가',
    phone: '02-000-0000',
    kakaoPlaceId: '123',
    kakaoPlaceUrl: 'https://place.map.kakao.com/123',
    status: 'PENDING'
}
const application = (over: Record<string, unknown> = {}) => ({
    id: 3,
    memberId: 11,
    memberName: '사장님',
    merchant,
    businessNumberLast4: '4321',
    businessStatus: 'ACTIVE',
    sameBusinessCount: 1,
    hasCertificate: true,
    certificatePurged: false,
    termsVersion: 'v1',
    status: 'PENDING',
    decisionReason: null,
    createdAt: '2026-12-01T10:00:00',
    decidedAt: null,
    decidedBy: null,
    ...over
})
const news = (over: Record<string, unknown> = {}) => ({
    id: 5,
    merchantId: 7,
    merchantName: '정문 김밥',
    merchantStatus: 'APPROVED',
    authorId: 11,
    kind: 'DISCOUNT_NEWS',
    title: '김밥 천 원 할인',
    body: '오늘만 할인해요',
    imageUrl: null,
    startAt: '2026-12-01T00:00:00',
    endAt: '2026-12-31T00:00:00',
    status: 'POSTED',
    hiddenReason: null,
    createdAt: '2026-12-01T10:00:00',
    ...over
})

beforeEach(() => {
    getAdminMe.mockResolvedValue(ok({ memberId: 1 }))
})
afterEach(() => {
    cleanup()
    vi.clearAllMocks()
})

describe('관리자 가게 신청', () => {
    it('대기 신청은 사업자번호 끝 4자리와 등록증 링크를 안전하게 보인다', async () => {
        getOwnerApplications.mockResolvedValue(page([application()]))
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        const card = await screen.findByRole('article', {
            name: '정문 김밥 신청'
        })
        expect(card.textContent).toContain('4321')
        expect(card.textContent).not.toMatch(/\d{3}-\d{2}-\d{5}/)
        const links = within(card).getAllByRole('link')
        for (const link of links.filter(l => l.getAttribute('target')))
            expect(link.getAttribute('rel')).toContain('noopener')
        expect(getOwnerApplications.mock.calls[0][0]).toBe('PENDING')
    })

    it('옛 거절 신청도 신청 때 적은 가게 정보라고 밝히고, 배지는 지금 가게 상태로 적는다(C-QA18)', async () => {
        getOwnerApplications.mockResolvedValue(
            page([
                application({
                    status: 'REJECTED',
                    decisionReason: '등록증과 가게 이름이 달라요',
                    merchant: { ...merchant, status: 'APPROVED' }
                })
            ])
        )
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        const card = await screen.findByRole('article', {
            name: '정문 김밥 신청'
        })
        expect(
            within(card).getByText('신청 때 적은 가게 정보예요')
        ).toBeTruthy()
        expect(within(card).getByText('지금 운영 중')).toBeTruthy()
    })

    it('등록증은 누를 때만 짧은 주소를 받아 이 자리에 보이고, 지운 뒤면 안내한다(C-QA10)', async () => {
        getOwnerApplications.mockResolvedValue(page([application()]))
        getOwnerCertificate.mockResolvedValueOnce({
            url: 'https://s3.example.com/owner-docs/1/a.jpg?X-Amz-Expires=300',
            expiresIn: 300
        })
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        const card = await screen.findByRole('article', {
            name: '정문 김밥 신청'
        })
        // 목록을 그리는 것만으로는 주소를 받지 않는다
        expect(getOwnerCertificate).not.toHaveBeenCalled()
        fireEvent.click(
            within(card).getByRole('button', { name: '등록증 사진 보기' })
        )
        const img = await within(card).findByRole('img', {
            name: '사업자등록증 사진'
        })
        expect(img.getAttribute('referrerpolicy')).toBe('no-referrer')
        expect(card.textContent).toContain('5분 동안 볼 수 있어요')

        getOwnerCertificate.mockRejectedValueOnce(
            new AxiosError('gone', '410', undefined, undefined, {
                status: 410,
                data: { code: 'OWNER_CERTIFICATE_GONE' }
            } as AxiosResponse)
        )
        fireEvent.click(within(card).getByRole('button', { name: '닫기' }))
        fireEvent.click(
            within(card).getByRole('button', { name: '등록증 사진 보기' })
        )
        expect((await within(card).findByRole('alert')).textContent).toContain(
            '보관 기간이 지나'
        )
    })

    it('승인은 확인 뒤 approve true 로 보낸다', async () => {
        getOwnerApplications.mockResolvedValue(page([application()]))
        decideOwnerApplication.mockResolvedValue(ok(application()))
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        fireEvent.click(await screen.findByRole('button', { name: '승인' }))
        fireEvent.click(lastButton('승인하기'))
        await waitFor(() =>
            expect(decideOwnerApplication).toHaveBeenCalledWith(3, {
                approve: true,
                reason: undefined
            })
        )
    })

    it('거절은 이유가 없으면 보내지 않는다', async () => {
        getOwnerApplications.mockResolvedValue(page([application()]))
        decideOwnerApplication.mockResolvedValue(ok(application()))
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        fireEvent.click(await screen.findByRole('button', { name: '거절' }))
        fireEvent.click(lastButton('거절하기'))
        expect(await screen.findByText('처리 사유를 적어 주세요.')).toBeTruthy()
        expect(decideOwnerApplication).not.toHaveBeenCalled()
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: '등록증과 가게 이름이 달라요' }
        })
        fireEvent.click(lastButton('거절하기'))
        await waitFor(() =>
            expect(decideOwnerApplication).toHaveBeenCalledWith(3, {
                approve: false,
                reason: '등록증과 가게 이름이 달라요'
            })
        )
    })

    it('거절 탭은 결정 버튼 없이 이유를 보인다', async () => {
        getOwnerApplications.mockResolvedValue(
            page([
                application({ status: 'REJECTED', decisionReason: '서류 다름' })
            ])
        )
        render(
            <Providers path="/admin/owner-applications?status=REJECTED">
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        expect(await screen.findByText(/서류 다름/)).toBeTruthy()
        expect(getOwnerApplications.mock.calls[0][0]).toBe('REJECTED')
        expect(screen.queryByRole('button', { name: '승인' })).toBeNull()
    })

    it('관리자가 아니면 안내만 보인다', async () => {
        getAdminMe.mockRejectedValue(
            new AxiosError('x', 'ERR_BAD_REQUEST', undefined, undefined, {
                status: 403,
                data: { code: 'ADMIN_ONLY', message: '' }
            } as AxiosResponse)
        )
        render(
            <Providers>
                <AdminOwnerApplicationsPage />
            </Providers>
        )
        expect((await screen.findByRole('alert')).textContent).toBe(
            '관리자만 볼 수 있어요.'
        )
        expect(getOwnerApplications).not.toHaveBeenCalled()
    })
})

describe('관리자 가게 소식', () => {
    it('내리기는 이유를 꼭 받고 보낸다', async () => {
        getOwnerNews.mockResolvedValue(page([news()]))
        hideOwnerNews.mockResolvedValue(ok(news({ status: 'HIDDEN' })))
        render(
            <Providers>
                <AdminOwnerNewsPage />
            </Providers>
        )
        fireEvent.click(await screen.findByRole('button', { name: '내리기' }))
        fireEvent.click(lastButton('내리기'))
        expect(await screen.findByText('처리 사유를 적어 주세요.')).toBeTruthy()
        expect(hideOwnerNews).not.toHaveBeenCalled()
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: '과장 광고' }
        })
        fireEvent.click(lastButton('내리기'))
        await waitFor(() =>
            expect(hideOwnerNews).toHaveBeenCalledWith(5, '과장 광고')
        )
    })

    it('가게 정지와 정지 풀기는 맞는 API 로 간다', async () => {
        getOwnerNews.mockResolvedValue(page([news()]))
        setMerchantSuspended.mockResolvedValue(ok(merchant))
        render(
            <Providers>
                <AdminOwnerNewsPage />
            </Providers>
        )
        fireEvent.click(
            await screen.findByRole('button', { name: '가게 정지' })
        )
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: '신고가 많음' }
        })
        fireEvent.click(lastButton('정지하기'))
        await waitFor(() =>
            expect(setMerchantSuspended).toHaveBeenCalledWith(
                7,
                true,
                '신고가 많음'
            )
        )
        cleanup()

        getOwnerNews.mockResolvedValue(
            page([news({ merchantStatus: 'SUSPENDED', status: 'HIDDEN' })])
        )
        render(
            <Providers path="/admin/owner-news?status=HIDDEN">
                <AdminOwnerNewsPage />
            </Providers>
        )
        expect(screen.queryByRole('button', { name: '내리기' })).toBeNull()
        fireEvent.click(
            await screen.findByRole('button', { name: '가게 정지 풀기' })
        )
        fireEvent.change(screen.getByRole('textbox'), {
            target: { value: '소명 확인' }
        })
        fireEvent.click(lastButton('정지 풀기'))
        await waitFor(() =>
            expect(setMerchantSuspended).toHaveBeenCalledWith(
                7,
                false,
                '소명 확인'
            )
        )
    })

    it('처리 기록은 가게 관리 동작도 한국어로 보인다', () => {
        expect(auditActionLabel('OWNER_APPROVE')).toBe('가게 승인')
        expect(auditActionLabel('OWNER_NEWS_HIDE')).toBe('가게 소식 내림')
        expect(auditActionLabel('MERCHANT_ACTIVATE')).toBe('가게 정지 해제')
    })
})
