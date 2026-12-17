import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { AxiosError, AxiosHeaders } from 'axios'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NewsView, OwnerMe } from '@owner/apis/owner'

const api = vi.hoisted(() => ({
    getOwnerMe: vi.fn(),
    applyOwner: vi.fn(),
    updateMerchant: vi.fn(),
    getMyNews: vi.fn(),
    getNews: vi.fn(),
    createNews: vi.fn(),
    updateNews: vi.fn(),
    deleteNews: vi.fn()
}))
vi.mock('@owner/apis/owner', () => api)
vi.mock('@/query/merchantQuery', () => ({
    useMerchantHistory: () => ({
        isSuccess: true,
        isError: false,
        data: { data: { count: 3, items: [] } }
    })
}))

import { ApprovedGate } from '@owner/App'
import { ApplyForm } from './ApplyPage'
import { HomePage } from './HomePage'
import { NewsEditor } from './NewsEditPage'

const NOW = new Date('2026-12-13T03:00:00Z')

const conflict = () =>
    new AxiosError(
        'x',
        'ERR',
        undefined,
        {},
        {
            status: 409,
            statusText: '',
            headers: {},
            config: { headers: new AxiosHeaders() },
            data: { code: 'OWNER_NEWS_CONFLICT', message: 'm' }
        }
    )

const news = (over: Partial<NewsView> = {}): NewsView => ({
    id: 41,
    kind: 'DISCOUNT_NEWS',
    title: '점심 국밥 1,000원 할인',
    body: '평일 11:30~14:00',
    imageUrl: null,
    startAt: '2026-12-13T11:00:00',
    endAt: '2026-12-20T23:59:00',
    status: 'POSTED',
    hiddenReason: null,
    version: 2,
    live: true,
    createdAt: '2026-12-13T10:00:00',
    updatedAt: '2026-12-13T10:00:00',
    ...over
})

const me = (state: OwnerMe['state']): OwnerMe => ({
    state,
    merchant:
        state === 'NONE'
            ? null
            : {
                  id: 7,
                  name: '한빛국밥',
                  address: '서울 마포구 월드컵로 1',
                  phone: '02-123-4567',
                  kakaoPlaceId: null,
                  kakaoPlaceUrl: null,
                  status: state,
                  approvedAt: null
              },
    application:
        state === 'NONE'
            ? null
            : {
                  id: 3,
                  status: state,
                  businessNumberLast4: '7891',
                  businessStatus: 'UNCHECKED',
                  decisionReason:
                      state === 'REJECTED' ? '등록증 사진이 흐려요' : null,
                  createdAt: '2026-12-13T09:00:00',
                  decidedAt: state === 'REJECTED' ? '2026-12-13T10:00:00' : null
              }
})

function wrap(ui: React.ReactNode, path = '/') {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } }
    })
    return render(
        <QueryClientProvider client={client}>
            <MemoryRouter initialEntries={[path]}>
                <Routes>
                    <Route
                        path="*"
                        element={ui}
                    />
                    <Route
                        path="/apply"
                        element={<p>신청 화면</p>}
                    />
                </Routes>
            </MemoryRouter>
        </QueryClientProvider>
    )
}

beforeEach(() => {
    Object.values(api).forEach(f => f.mockReset())
})
afterEach(cleanup)

describe('소식 쓰기·고치기', () => {
    it('입력하면 미리보기가 사용자 앱 카드 모양으로 바뀐다', () => {
        wrap(<NewsEditor now={NOW} />)
        fireEvent.click(screen.getByRole('radio', { name: '할인' }))
        fireEvent.change(screen.getByLabelText('제목'), {
            target: { value: '점심 할인' }
        })
        fireEvent.change(screen.getByLabelText('내용'), {
            target: { value: '포장도 돼요' }
        })
        const preview =
            screen.getByText('손님에게 이렇게 보여요').parentElement!
        expect(preview.textContent).toContain('할인 소식')
        expect(preview.textContent).toContain('점심 할인')
        expect(preview.textContent).toContain('포장도 돼요')
        expect(preview.textContent).toContain('12월 13일 ~ 12월 20일')
    })

    it('틀린 입력은 보내지 않고 이유를 보여 준다', () => {
        wrap(<NewsEditor now={NOW} />)
        fireEvent.change(screen.getByLabelText('내용'), {
            target: { value: 'www.abc.com' }
        })
        fireEvent.click(screen.getByRole('button', { name: '올리기' }))
        expect(screen.getByText('소식 종류를 골라 주세요.')).toBeTruthy()
        expect(screen.getByText('인터넷 주소는 넣을 수 없어요.')).toBeTruthy()
        expect(api.createNews).not.toHaveBeenCalled()
    })

    it('고치기는 version 을 보내고, 409 면 최신 내용 불러오기를 띄운다', async () => {
        api.updateNews.mockRejectedValue(conflict())
        const reload = vi.fn()
        wrap(
            <NewsEditor
                news={news()}
                onReload={reload}
                now={NOW}
            />
        )
        fireEvent.change(screen.getByLabelText('제목'), {
            target: { value: '점심 2,000원 할인' }
        })
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: '고친 내용 올리기' })
            )
        })
        expect(api.updateNews).toHaveBeenCalledWith(
            41,
            expect.objectContaining({
                title: '점심 2,000원 할인',
                version: 2,
                endAt: '2026-12-20T23:59:00'
            })
        )
        await screen.findByText(/다른 곳에서 먼저 고쳤어요/)
        fireEvent.click(
            screen.getByRole('button', { name: '최신 내용 불러오기' })
        )
        expect(reload).toHaveBeenCalled()
    })

    it('운영자가 내린 소식은 고칠 수 없고 지우기만 된다', () => {
        wrap(
            <NewsEditor
                news={news({
                    status: 'HIDDEN',
                    hiddenReason: '신고 누적',
                    live: false
                })}
                now={NOW}
            />
        )
        expect(screen.getByText(/신고 누적/)).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '고친 내용 올리기' })
        ).toBeNull()
        expect(screen.getByRole('button', { name: '소식 지우기' })).toBeTruthy()
    })
})

describe('가게 신청', () => {
    const empty = { name: '', address: '', phone: '', kakaoPlaceUrl: '' }

    it('사업자번호 검증 숫자가 틀리면 바로 알려 준다', () => {
        wrap(<ApplyForm initial={empty} />)
        fireEvent.change(screen.getByLabelText('사업자등록번호'), {
            target: { value: '1234567890' }
        })
        expect(
            (screen.getByLabelText('사업자등록번호') as HTMLInputElement).value
        ).toBe('123-45-67890')
        expect(screen.getByText(/번호가 맞지 않아요/)).toBeTruthy()
    })

    it('사진·약관이 없으면 보내지 않는다', () => {
        wrap(
            <ApplyForm
                initial={{
                    ...empty,
                    name: '한빛국밥',
                    address: '서울 마포구 월드컵로 1',
                    phone: '02-123-4567'
                }}
            />
        )
        fireEvent.change(screen.getByLabelText('사업자등록번호'), {
            target: { value: '1234567891' }
        })
        fireEvent.click(screen.getByRole('button', { name: '신청하기' }))
        expect(
            screen.getByText('사업자등록증 사진을 올려 주세요.')
        ).toBeTruthy()
        expect(screen.getByText('약관에 동의해 주세요.')).toBeTruthy()
        expect(api.applyOwner).not.toHaveBeenCalled()
    })
})

describe('상태에 따라 화면 나누기', () => {
    it('신청 전이면 신청 화면으로', async () => {
        api.getOwnerMe.mockResolvedValue(me('NONE'))
        wrap(<ApprovedGate />)
        await screen.findByText('신청 화면')
    })
    it('확인 중', async () => {
        api.getOwnerMe.mockResolvedValue(me('PENDING'))
        wrap(<ApprovedGate />)
        await screen.findByText('확인하고 있어요')
    })
    it('거절이면 이유와 다시 신청', async () => {
        api.getOwnerMe.mockResolvedValue(me('REJECTED'))
        wrap(<ApprovedGate />)
        await screen.findByText('등록증 사진이 흐려요')
        // 관리자 화면과 같은 낱말을 쓴다(C-QA11). '반려'는 쓰지 않는다
        screen.getByText('신청이 거절됐어요')
        screen.getByText('거절 이유')
        expect(screen.queryByText(/반려/)).toBeNull()
        expect(
            screen
                .getByRole('link', { name: '다시 신청하기' })
                .getAttribute('href')
        ).toBe('/apply')
    })
    it('정지', async () => {
        api.getOwnerMe.mockResolvedValue(me('SUSPENDED'))
        wrap(<ApprovedGate />)
        await screen.findByText('가게가 이용 정지됐어요')
    })
})

describe('홈', () => {
    it('기간이 끝난 내린 소식은 확인할 일로 세지 않는다', async () => {
        api.getOwnerMe.mockResolvedValue(me('APPROVED'))
        api.getMyNews.mockResolvedValue({
            content: [
                news({
                    id: 1,
                    title: '게시 중 글',
                    endAt: '2099-12-31T23:59:00'
                }),
                news({
                    id: 4,
                    title: '끝난 내린 글',
                    status: 'HIDDEN',
                    live: false,
                    endAt: '2026-01-02T00:00:00'
                })
            ],
            totalElements: 2,
            totalPages: 1,
            number: 0,
            size: 50
        })
        wrap(<HomePage />)
        await screen.findByText('끝난 내린 글')
        expect(screen.queryByText(/운영자가 내린 소식이/)).toBeNull()
        expect(
            screen.queryByText('지금 손님에게 보이는 소식이 없어요')
        ).toBeNull()
    })

    it('보이는 소식이 없으면 새 소식을 쓰라고 먼저 알려 준다', async () => {
        api.getOwnerMe.mockResolvedValue(me('APPROVED'))
        api.getMyNews.mockResolvedValue({
            content: [
                news({
                    id: 3,
                    title: '지난 글',
                    startAt: '2026-01-01T00:00:00',
                    endAt: '2026-01-02T00:00:00',
                    live: false
                })
            ],
            totalElements: 1,
            totalPages: 1,
            number: 0,
            size: 50
        })
        wrap(<HomePage />)
        const todo = await screen.findByText(
            '지금 손님에게 보이는 소식이 없어요'
        )
        expect(todo.closest('a')?.getAttribute('href')).toBe('/news/new')
    })

    it('오늘 쿠폰 수와 상태별 소식을 보여 준다', async () => {
        api.getOwnerMe.mockResolvedValue(me('APPROVED'))
        api.getMyNews.mockResolvedValue({
            content: [
                news({ id: 1, title: '게시 중 글' }),
                news({
                    id: 2,
                    title: '내린 글',
                    status: 'HIDDEN',
                    live: false,
                    endAt: '2099-12-31T23:59:00',
                    hiddenReason: '신고'
                })
            ],
            totalElements: 2,
            totalPages: 1,
            number: 0,
            size: 50
        })
        wrap(<HomePage />)
        expect(screen.getByText('3건')).toBeTruthy()
        await screen.findByText('게시 중 글')
        expect(screen.getByText('게시 중 1')).toBeTruthy()
        expect(screen.getByText('운영자가 내림 1')).toBeTruthy()
        expect(screen.getByText('내린 이유: 신고')).toBeTruthy()
        expect(
            screen
                .getByText('운영자가 내린 소식이 1개 있어요')
                .closest('a')
                ?.getAttribute('href')
        ).toBe('/news/2')
        await waitFor(() =>
            expect(screen.getByRole('link', { name: '소식 쓰기' })).toBeTruthy()
        )
    })
})
