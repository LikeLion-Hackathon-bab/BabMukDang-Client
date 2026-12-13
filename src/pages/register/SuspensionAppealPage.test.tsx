// 정지 안내·이의 제기 화면(C-UX14)
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'
import type { ReactNode } from 'react'

const obtainAppealToken = vi.fn()
const getAppealView = vi.fn()
const sendAppeal = vi.fn()
vi.mock('@/apis/suspensionAppeal', () => ({
    obtainAppealToken: () => obtainAppealToken(),
    getAppealView: (t: string) => getAppealView(t),
    sendAppeal: (t: string, r: string) => sendAppeal(t, r)
}))
vi.mock('./StartRegisterPage', () => ({
    KakaoLoginButton: () => (
        <a href="/oauth2/authorization/kakao">카카오톡으로 시작하기</a>
    )
}))

import { SuspensionAppealPage } from './SuspensionAppealPage'

const VIEW = {
    suspended: true,
    suspendedAt: '2026-12-12T10:00:00',
    canAppeal: true,
    appeal: null,
    contactEmail: 'help@example.com'
}

function renderPage() {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    const wrap = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={cache}>
            <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
    )
    return render(<SuspensionAppealPage />, { wrapper: wrap })
}

function apiError(status: number, code: string) {
    return new AxiosError('x', undefined, undefined, undefined, {
        status,
        data: { code }
    } as AxiosResponse)
}

beforeEach(() => {
    obtainAppealToken.mockReset()
    getAppealView.mockReset()
    sendAppeal.mockReset()
})
afterEach(cleanup)

describe('정지 안내 화면', () => {
    it('이유를 10자 이상 적어야 보내고, 보낸 뒤에는 확인 중으로 바뀐다', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'token', token: 'tk' })
        getAppealView.mockResolvedValue({ data: VIEW })
        sendAppeal.mockResolvedValue({
            data: {
                ...VIEW,
                canAppeal: false,
                appeal: {
                    status: 'PENDING',
                    reason: '광고 글을 올린 적이 없어요',
                    createdAt: '2026-12-12T11:00:00',
                    decisionNote: null,
                    decidedAt: null
                }
            }
        })
        renderPage()
        const box = await screen.findByLabelText('이의 제기 이유')
        expect(screen.getByText('정지된 날: 2026년 12월 12일')).toBeTruthy()
        expect(
            screen
                .getByRole('link', { name: 'help@example.com' })
                .getAttribute('href')
        ).toBe('mailto:help@example.com')

        fireEvent.change(box, { target: { value: '억울해요' } })
        fireEvent.click(
            screen.getByRole('button', { name: '이의 제기 보내기' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '10자 이상'
        )
        expect(sendAppeal).not.toHaveBeenCalled()

        fireEvent.change(box, {
            target: { value: '  광고 글을 올린 적이 없어요  ' }
        })
        fireEvent.click(
            screen.getByRole('button', { name: '이의 제기 보내기' })
        )
        await waitFor(() =>
            expect(sendAppeal).toHaveBeenCalledWith(
                'tk',
                '광고 글을 올린 적이 없어요'
            )
        )
        expect(
            await screen.findByText(
                '이의 제기를 보냈어요. 운영자가 확인하고 있어요.'
            )
        ).toBeTruthy()
        expect(screen.queryByLabelText('이의 제기 이유')).toBeNull()
    })

    it('정지를 유지했으면 운영자 답을 보여 주고 다시 보낼 수 없다', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'token', token: 'tk' })
        getAppealView.mockResolvedValue({
            data: {
                ...VIEW,
                canAppeal: false,
                appeal: {
                    status: 'REJECTED',
                    reason: '오해예요 다시 봐 주세요',
                    createdAt: '2026-12-12T11:00:00',
                    decisionNote: '대화 기록을 다시 확인했어요',
                    decidedAt: '2026-12-12T12:00:00'
                }
            }
        })
        renderPage()
        expect(
            await screen.findByText(
                '운영자가 확인했고 정지를 유지하기로 했어요.'
            )
        ).toBeTruthy()
        expect(
            screen.getByText('운영자 답: 대화 기록을 다시 확인했어요')
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '이의 제기 보내기' })
        ).toBeNull()
    })

    it('이미 보낸 경우 서버 답을 알기 쉬운 말로', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'token', token: 'tk' })
        getAppealView.mockResolvedValue({ data: VIEW })
        sendAppeal.mockRejectedValue(apiError(409, 'APPEAL_ALREADY_SENT'))
        renderPage()
        fireEvent.change(await screen.findByLabelText('이의 제기 이유'), {
            target: { value: '광고 글을 올린 적이 없어요' }
        })
        fireEvent.click(
            screen.getByRole('button', { name: '이의 제기 보내기' })
        )
        expect((await screen.findByRole('alert')).textContent).toBe(
            '이번 정지에 대한 이의 제기는 이미 보냈어요.'
        )
    })

    it('본인 확인 토큰이 없으면 다시 로그인하라고 안내한다', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'login' })
        renderPage()
        expect(await screen.findByText(/카카오로 다시 로그인하면/)).toBeTruthy()
        expect(
            screen.getByRole('link', { name: '카카오톡으로 시작하기' })
        ).toBeTruthy()
        expect(getAppealView).not.toHaveBeenCalled()
    })

    it('토큰 시간이 지났으면(401) 다시 로그인 안내', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'token', token: 'old' })
        getAppealView.mockRejectedValue(apiError(401, 'REQUEST_012'))
        renderPage()
        expect(await screen.findByText(/카카오로 다시 로그인하면/)).toBeTruthy()
    })

    it('정지가 풀렸으면 다시 로그인하라고 알린다', async () => {
        obtainAppealToken.mockResolvedValue({ kind: 'token', token: 'tk' })
        getAppealView.mockResolvedValue({ data: { ...VIEW, suspended: false } })
        renderPage()
        expect(
            await screen.findByText(
                '정지가 풀렸어요. 다시 로그인하면 쓸 수 있어요.'
            )
        ).toBeTruthy()
    })

    it('불러오지 못하면 다시 불러오기', async () => {
        obtainAppealToken.mockRejectedValueOnce(new Error('network'))
        renderPage()
        expect(
            await screen.findByText('정지 정보를 불러오지 못했어요.')
        ).toBeTruthy()
    })
})
