import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AxiosError, type AxiosResponse } from 'axios'

const createReport = vi.fn()
vi.mock('@/apis/report', () => ({
    createReport: (body: unknown) => createReport(body)
}))

import { ReportSheet } from './ReportSheet'

function renderSheet(
    target: {
        type: 'COMMENT' | 'MEMBER'
        id: number
        context?: 'meeting'
    } = { type: 'COMMENT', id: 7 }
) {
    const onClose = vi.fn()
    const onReported = vi.fn()
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    render(
        <QueryClientProvider client={cache}>
            <ReportSheet
                target={target}
                onClose={onClose}
                onReported={onReported}
            />
        </QueryClientProvider>
    )
    return { onClose, onReported }
}

function apiError(status: number, code: string) {
    return new AxiosError('fail', 'ERR_BAD_REQUEST', undefined, undefined, {
        status,
        data: { code, message: '' }
    } as AxiosResponse)
}

describe('신고 시트', () => {
    afterEach(() => {
        cleanup()
        createReport.mockReset()
    })

    it('밥약에서 만난 사람은 노쇼·만남 중 행동·미성년자 의심 사유를 앞에 보인다(E-06)', async () => {
        createReport.mockResolvedValue({ code: 201, message: '', data: {} })
        const { onReported } = renderSheet({
            type: 'MEMBER',
            id: 9,
            context: 'meeting'
        })
        expect(
            screen.getByRole('dialog', { name: '함께한 사람 신고하기' })
        ).toBeTruthy()
        const radios = screen.getAllByRole('radio')
        expect(radios[0].getAttribute('value')).toBe('NO_SHOW')
        expect(screen.getByLabelText('미성년자로 의심돼요')).toBeTruthy()
        fireEvent.click(screen.getByLabelText('약속에 나오지 않았어요(노쇼)'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() => expect(onReported).toHaveBeenCalledTimes(1))
        expect(createReport).toHaveBeenCalledWith({
            targetType: 'MEMBER',
            targetId: 9,
            reason: 'NO_SHOW',
            detail: undefined
        })
    })

    it('옛 서버가 밥약 사유를 몰라 거절하면 기타로 사유 이름을 적어 다시 보낸다', async () => {
        createReport
            .mockRejectedValueOnce(apiError(400, 'COMMON_400'))
            .mockResolvedValueOnce({ code: 201, message: '', data: {} })
        const { onReported } = renderSheet({
            type: 'MEMBER',
            id: 9,
            context: 'meeting'
        })
        fireEvent.click(screen.getByLabelText('약속에 나오지 않았어요(노쇼)'))
        fireEvent.change(screen.getByLabelText(/신고 내용/), {
            target: { value: '연락도 없었어요' }
        })
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() => expect(onReported).toHaveBeenCalledTimes(1))
        expect(createReport).toHaveBeenLastCalledWith({
            targetType: 'MEMBER',
            targetId: 9,
            reason: 'ETC',
            detail: '약속에 나오지 않았어요(노쇼): 연락도 없었어요'
        })
    })

    it('이미 신고한 대상 같은 거절은 다시 보내지 않는다', async () => {
        createReport.mockRejectedValueOnce(apiError(409, 'REPORT_DUPLICATE'))
        renderSheet({ type: 'MEMBER', id: 9, context: 'meeting' })
        fireEvent.click(screen.getByLabelText('미성년자로 의심돼요'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe(
                '이미 신고한 대상이에요.'
            )
        )
        expect(createReport).toHaveBeenCalledTimes(1)
    })

    it('글·댓글 신고에는 밥약 사유가 없다', () => {
        renderSheet()
        expect(
            screen.queryByLabelText('약속에 나오지 않았어요(노쇼)')
        ).toBeNull()
    })

    it('기타를 고르면 내용을 적어야 보낸다', async () => {
        createReport.mockResolvedValue({ code: 201, message: '', data: {} })
        const { onReported, onClose } = renderSheet()
        expect(
            screen.getByRole('dialog', { name: '댓글 신고하기' })
        ).toBeTruthy()

        fireEvent.click(screen.getByLabelText('기타(직접 입력)'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        expect(screen.getByRole('alert').textContent).toBe(
            '기타를 고르면 신고 내용을 적어 주세요.'
        )
        expect(createReport).not.toHaveBeenCalled()

        fireEvent.change(screen.getByLabelText(/신고 내용/), {
            target: { value: '  광고 링크를 계속 올려요  ' }
        })
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() => expect(onReported).toHaveBeenCalledTimes(1))
        expect(createReport).toHaveBeenCalledWith({
            targetType: 'COMMENT',
            targetId: 7,
            reason: 'ETC',
            detail: '광고 링크를 계속 올려요'
        })
        expect(onClose).toHaveBeenCalled()
    })

    it('사유를 고르지 않으면 보내지 않는다', () => {
        renderSheet()
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        expect(screen.getByRole('alert').textContent).toBe(
            '신고 사유를 골라 주세요.'
        )
        expect(createReport).not.toHaveBeenCalled()
    })

    it('이미 신고한 대상(409)이면 안내하고 시트를 닫지 않는다', async () => {
        createReport.mockRejectedValue(apiError(409, 'REPORT_DUPLICATE'))
        const { onReported, onClose } = renderSheet()
        fireEvent.click(screen.getByLabelText('스팸·광고'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toBe(
                '이미 신고한 대상이에요.'
            )
        )
        expect(createReport).toHaveBeenCalledWith({
            targetType: 'COMMENT',
            targetId: 7,
            reason: 'SPAM',
            detail: undefined
        })
        expect(onReported).not.toHaveBeenCalled()
        expect(onClose).not.toHaveBeenCalled()
    })

    it('너무 많이 신고하면(429) 내일 다시 하라고 안내한다', async () => {
        createReport.mockRejectedValue(apiError(429, 'REPORT_TOO_MANY'))
        renderSheet()
        fireEvent.click(screen.getByLabelText('사기·거래 유도'))
        fireEvent.click(screen.getByRole('button', { name: '신고하기' }))
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toContain(
                '내일 다시 시도해 주세요.'
            )
        )
    })
})
