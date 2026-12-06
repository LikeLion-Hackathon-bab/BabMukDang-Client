import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AxiosError } from 'axios'

const api = vi.hoisted(() => ({ createInquiry: vi.fn() }))
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/inquiry', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('@/apis/inquiry')),
    ...api
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() })
}))

import { INQUIRY_SENT_NOTICE, InquiryFormPage } from './InquiryFormPage'
import { charCount, inquiryErrors } from './inquiryForm'
import { apiError, LocationProbe, renderAt } from './supportTestUtils'

function renderForm() {
    return renderAt('/settings/inquiries/new', [
        {
            path: '/settings/inquiries/new',
            element: <InquiryFormPage appVersion="1.0.0 (abc1234)" />
        },
        {
            path: '/settings/inquiries',
            element: <LocationProbe label="내 문의 내역" />
        }
    ])
}

function fillValid() {
    fireEvent.change(screen.getByLabelText('문의 종류'), {
        target: { value: 'BUG' }
    })
    fireEvent.change(screen.getByLabelText('제목'), {
        target: { value: '  사진이 안 올라가요 ' }
    })
    fireEvent.change(screen.getByLabelText('내용'), {
        target: { value: '식사 인증에서 사진을 고르면 멈춰요.' }
    })
}

const send = () =>
    fireEvent.click(screen.getByRole('button', { name: '문의 보내기' }))

describe('문의하기(C-SUP1)', () => {
    beforeEach(() => {
        api.createInquiry.mockResolvedValue({
            data: {
                id: 7,
                status: 'RECEIVED',
                createdAt: '2026-11-29T12:00:00'
            }
        })
    })
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('숨김 알림에서 오면 이의 제기로 미리 채우고 그대로 보낼 수 있다(E-05)', async () => {
        renderAt('/settings/inquiries/new?appeal=article-8', [
            {
                path: '/settings/inquiries/new',
                element: <InquiryFormPage appVersion="" />
            },
            {
                path: '/settings/inquiries',
                element: <LocationProbe label="내 문의 내역" />
            }
        ])
        expect(
            (screen.getByLabelText('문의 종류') as HTMLSelectElement).value
        ).toBe('ETC')
        expect((screen.getByLabelText('제목') as HTMLInputElement).value).toBe(
            '숨겨진 글 이의 제기'
        )
        expect(
            screen.getByText(/신고한 사람은 알려 드리지 않아요/)
        ).toBeTruthy()
        fireEvent.change(screen.getByLabelText('내용'), {
            target: {
                value: '숨겨진 글(번호 8)에 이의가 있어요.\n이유: 직접 먹은 밥 사진이에요.'
            }
        })
        send()
        await waitFor(() => expect(api.createInquiry).toHaveBeenCalledTimes(1))
        expect(api.createInquiry.mock.calls[0][0]).toMatchObject({
            category: 'ETC',
            title: '숨겨진 글 이의 제기'
        })
    })

    it('appeal 값 모양이 다르면 미리 채우지 않는다', () => {
        renderAt('/settings/inquiries/new?appeal=member-1', [
            { path: '/settings/inquiries/new', element: <InquiryFormPage /> }
        ])
        expect(
            (screen.getByLabelText('문의 종류') as HTMLSelectElement).value
        ).toBe('')
    })

    it('비었거나 짧으면 칸 아래에 이유를 보이고 보내지 않는다', () => {
        renderForm()
        send()
        expect(screen.getByText('문의 종류를 골라 주세요.')).toBeTruthy()
        expect(screen.getByText(/제목은 2자 이상 60자 이하/)).toBeTruthy()
        expect(screen.getByText(/내용은 10자 이상 2000자 이하/)).toBeTruthy()
        const category = screen.getByLabelText('문의 종류')
        expect(document.activeElement).toBe(category)
        expect(category.getAttribute('aria-invalid')).toBe('true')
        expect(
            screen.getByLabelText('제목').getAttribute('aria-describedby')
        ).toBe('inquiry-title-count inquiry-title-error')
        expect(api.createInquiry).not.toHaveBeenCalled()
    })

    // maxLength 는 UTF-16 단위(이모지 2)라 넉넉히 두고, 실제 상한은 글자 수 검사가 막는다
    it('글자 수를 보여 주고, 입력 상한은 이모지를 막지 않게 넉넉히 둔다', () => {
        renderForm()
        const title = screen.getByLabelText('제목') as HTMLInputElement
        fireEvent.change(title, { target: { value: '안녕' } })
        expect(screen.getByText('2/60')).toBeTruthy()
        expect(title.maxLength).toBe(120)
        expect(
            (screen.getByLabelText('내용') as HTMLTextAreaElement).maxLength
        ).toBe(4000)
        expect(screen.getByText('0/2000')).toBeTruthy()
    })

    it('메일로 받기를 고르면 메일 칸이 생기고 형식을 검사한다', () => {
        renderForm()
        fillValid()
        fireEvent.click(screen.getByLabelText('메일로도 받을게요'))
        const email = screen.getByLabelText('답 받을 메일')
        fireEvent.change(email, { target: { value: 'not-mail' } })
        send()
        expect(screen.getByText('메일 주소 형식을 확인해 주세요.')).toBeTruthy()
        expect(document.activeElement).toBe(email)
        expect(api.createInquiry).not.toHaveBeenCalled()
    })

    it('보내는 동안 버튼이 막히고, 성공하면 앞뒤 공백을 뺀 값·앱 버전을 보내고 내 문의 내역으로 간다', async () => {
        let finish: (v: unknown) => void = () => {}
        api.createInquiry.mockReturnValue(new Promise(r => (finish = r)))
        renderForm()
        fillValid()
        fireEvent.click(screen.getByLabelText('메일로도 받을게요'))
        fireEvent.change(screen.getByLabelText('답 받을 메일'), {
            target: { value: ' me@example.com ' }
        })
        send()
        const button = await screen.findByRole('button', { name: '보내는 중…' })
        expect((button as HTMLButtonElement).disabled).toBe(true)
        fireEvent.click(button)
        expect(api.createInquiry).toHaveBeenCalledTimes(1)
        const [body, key] = api.createInquiry.mock.calls[0]
        expect(body).toEqual({
            category: 'BUG',
            title: '사진이 안 올라가요',
            content: '식사 인증에서 사진을 고르면 멈춰요.',
            replyEmail: 'me@example.com',
            appVersion: '1.0.0 (abc1234)'
        })
        expect(typeof key).toBe('string')
        expect(key.length).toBeGreaterThan(0)
        expect(key.length).toBeLessThanOrEqual(64)
        finish({ data: { id: 7, status: 'RECEIVED', createdAt: '' } })
        expect(
            await screen.findByText(`내 문의 내역:${INQUIRY_SENT_NOTICE}`)
        ).toBeTruthy()
    })

    it('응답을 못 받아 다시 보내면 같은 Idempotency-Key 를 쓴다', async () => {
        api.createInquiry.mockRejectedValueOnce(new AxiosError('Network Error'))
        renderForm()
        fillValid()
        send()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '인터넷 연결'
        )
        send()
        await screen.findByText(/내 문의 내역:/)
        const keys = api.createInquiry.mock.calls.map(c => c[1])
        expect(keys).toHaveLength(2)
        expect(keys[0]).toBe(keys[1])
    })

    it('실패 뒤 입력을 바꿔 보내면 새 키, 되돌리면 그 입력의 키를 다시 만든다', async () => {
        api.createInquiry
            .mockRejectedValueOnce(new AxiosError('Network Error'))
            .mockRejectedValueOnce(new AxiosError('Network Error'))
        renderForm()
        fillValid()
        send()
        await screen.findByRole('alert')
        fireEvent.change(screen.getByLabelText('제목'), {
            target: { value: '사진이 안 올라가요 (아이폰)' }
        })
        send()
        await waitFor(() => expect(api.createInquiry).toHaveBeenCalledTimes(2))
        await screen.findByRole('alert')
        send()
        await screen.findByText(/내 문의 내역:/)
        const keys = api.createInquiry.mock.calls.map(c => c[1])
        expect(keys[1]).not.toBe(keys[0])
        // 입력이 그대로인 재시도는 같은 키
        expect(keys[2]).toBe(keys[1])
    })

    it('이모지는 한 글자로 센다(서버 codePointCount 와 같음)', () => {
        renderForm()
        fireEvent.change(screen.getByLabelText('제목'), {
            target: { value: ' 🍚🍜 ' }
        })
        expect(screen.getByText('2/60')).toBeTruthy()
    })

    it('하루 한도(429)와 입력 오류(400)를 따로 안내한다', async () => {
        api.createInquiry.mockRejectedValueOnce(
            apiError(429, 'INQUIRY_DAILY_LIMIT')
        )
        renderForm()
        fillValid()
        send()
        expect((await screen.findByRole('alert')).textContent).toContain(
            '하루에 5건까지'
        )
        api.createInquiry.mockRejectedValueOnce(apiError(400, 'INVALID_INPUT'))
        send()
        await waitFor(() =>
            expect(screen.getByRole('alert').textContent).toContain(
                '입력한 내용을 다시 확인해 주세요'
            )
        )
    })
})

describe('문의 입력 검사', () => {
    const ok = {
        category: 'ETC',
        title: '제목',
        content: '열 글자가 넘는 내용이에요',
        wantsEmail: false,
        replyEmail: ''
    }
    it('앞뒤 공백을 뺀 길이로 센다', () => {
        expect(inquiryErrors(ok)).toEqual({})
        expect(inquiryErrors({ ...ok, title: ' 가 ' }).title).toBeTruthy()
        expect(
            inquiryErrors({ ...ok, content: '   짧아요         ' }).content
        ).toBeTruthy()
        expect(
            inquiryErrors({ ...ok, title: '가'.repeat(61) }).title
        ).toBeTruthy()
        expect(inquiryErrors({ ...ok, wantsEmail: true }).replyEmail).toBe(
            '답 받을 메일을 적어 주세요.'
        )
    })

    it('이모지·한글 조합을 서버처럼 코드 포인트로 센다', () => {
        expect(charCount(' 🍚🍜 ')).toBe(2)
        expect(
            inquiryErrors({ ...ok, title: '🍚'.repeat(60) }).title
        ).toBeUndefined()
        expect(
            inquiryErrors({ ...ok, title: '🍚'.repeat(61) }).title
        ).toBeTruthy()
        expect(inquiryErrors({ ...ok, title: '🍚' }).title).toBeTruthy()
        expect(
            inquiryErrors({ ...ok, content: '😀'.repeat(10) }).content
        ).toBeUndefined()
        expect(
            inquiryErrors({ ...ok, content: '😀'.repeat(9) }).content
        ).toBeTruthy()
    })

    it('메일 형식은 서버 식과 같다', () => {
        const mail = (replyEmail: string) =>
            inquiryErrors({ ...ok, wantsEmail: true, replyEmail }).replyEmail
        expect(mail('me@example.com')).toBeUndefined()
        expect(mail('first.last+tag@mail.example.co.kr')).toBeUndefined()
        expect(mail('me@example.c')).toBeTruthy()
        expect(mail('me@exa_mple.com')).toBeTruthy()
        expect(mail('나@example.com')).toBeTruthy()
        expect(mail('me@@example.com')).toBeTruthy()
        expect(mail('me@example')).toBeTruthy()
    })
})
