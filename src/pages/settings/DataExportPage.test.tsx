import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { takeResumePath } from '@/lib/resumeAfterLogin'

const api = vi.hoisted(() => ({
    getDataExportState: vi.fn(),
    requestDataExport: vi.fn(),
    downloadDataExport: vi.fn()
}))
vi.mock('@/apis/client', () => ({ client: {} }))
vi.mock('@/apis/dataExport', async () => ({
    ...(await vi.importActual<Record<string, unknown>>('@/apis/dataExport')),
    ...api
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() }),
    useBottomNav: () => ({ hideBottomNav: vi.fn(), resetBottomNav: vi.fn() })
}))

import { filenameOf } from '@/apis/dataExport'
import { DataExportPage } from './DataExportPage'
import { apiError, renderAt } from './supportTestUtils'

const ready = {
    id: 11,
    status: 'READY',
    requestedAt: '2026-11-29T12:00:00',
    expiresAt: '2026-11-30T12:00:00',
    downloadCount: 0
}

const renderPage = () =>
    renderAt('/settings/data-export', [
        { path: '/settings/data-export', element: <DataExportPage /> }
    ])

describe('내 정보 내려받기(C-SUP1)', () => {
    let clicked: HTMLAnchorElement[]
    beforeEach(() => {
        // 한국 2026-11-29 15시
        vi.useFakeTimers({ toFake: ['Date'] })
        vi.setSystemTime(new Date('2026-11-29T06:00:00Z'))
        clicked = []
        vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
            function (this: HTMLAnchorElement) {
                clicked.push(this)
            }
        )
        URL.createObjectURL = vi.fn(() => 'blob:local/1')
        URL.revokeObjectURL = vi.fn()
        api.getDataExportState.mockResolvedValue({
            data: { reauthRequired: false, latest: null }
        })
    })
    afterEach(() => {
        cleanup()
        vi.useRealTimers()
        vi.restoreAllMocks()
        vi.clearAllMocks()
        sessionStorage.clear()
    })

    it('담기는 내용을 설명하고, 재인증이 필요하면 카카오 다시 로그인으로 돌아올 곳을 맡긴다', async () => {
        api.getDataExportState.mockResolvedValue({
            data: { reauthRequired: true, latest: null }
        })
        renderPage()
        const link = await screen.findByRole('link', {
            name: '카카오로 다시 로그인'
        })
        expect(
            screen.getByRole('region', { name: '파일에 담기는 내용' })
                .textContent
        ).toContain('친구 목록(닉네임만)')
        expect(
            screen.queryByRole('button', { name: '내려받기 요청' })
        ).toBeNull()
        expect(link.getAttribute('href')).toContain(
            '/oauth2/authorization/kakao'
        )
        link.addEventListener('click', e => e.preventDefault())
        fireEvent.click(link)
        expect(takeResumePath()).toBe('/settings/data-export')
    })

    it('요청하면 상태·만료 시각을 보이고, 인증된 client 로 받은 파일을 a[download] 로 저장한다', async () => {
        api.requestDataExport.mockResolvedValue({ data: ready })
        const blob = new Blob(['{}'], { type: 'application/json' })
        api.downloadDataExport.mockResolvedValue({
            blob,
            filename: 'babmukdang-my-data-20261129.json'
        })
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '내려받기 요청' })
        )
        const download = await screen.findByRole('button', {
            name: '파일 내려받기'
        })
        const status = screen.getByRole('region', { name: '요청 상태' })
        expect(status.textContent).toContain('내려받을 수 있어요')
        expect(status.textContent).toContain('11월 30일 오후 12:00까지')
        expect(screen.getByRole('status').textContent).toContain('준비했어요')

        fireEvent.click(download)
        await waitFor(() => expect(clicked).toHaveLength(1))
        expect(api.downloadDataExport).toHaveBeenCalledWith(11)
        expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
        expect(clicked[0].download).toBe('babmukdang-my-data-20261129.json')
        expect(clicked[0].getAttribute('href')).toBe('blob:local/1')
        expect(screen.getByRole('status').textContent).toBe(
            '파일을 내려받았어요.'
        )
    })

    it('파일 이름 헤더를 못 읽으면 한국 날짜로 이름을 짓는다', async () => {
        api.getDataExportState.mockResolvedValue({
            data: { reauthRequired: false, latest: ready }
        })
        api.downloadDataExport.mockResolvedValue({
            blob: new Blob(['{}']),
            filename: null
        })
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '파일 내려받기' })
        )
        await waitFor(() => expect(clicked).toHaveLength(1))
        expect(clicked[0].download).toBe('babmukdang-my-data-20261129.json')
    })

    it('서버가 재인증을 요구하면(403) 다시 로그인 안내로 바뀐다', async () => {
        api.requestDataExport.mockRejectedValue(
            apiError(403, 'REAUTH_REQUIRED')
        )
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '내려받기 요청' })
        )
        expect(
            await screen.findByRole('link', { name: '카카오로 다시 로그인' })
        ).toBeTruthy()
        expect(screen.getByRole('alert').textContent).toContain('다시 로그인')
    })

    it('재인증이 아닌 403 이면 다시 로그인을 권하지 않는다', async () => {
        api.requestDataExport.mockRejectedValue(apiError(403, 'FORBIDDEN'))
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '내려받기 요청' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '요청하지 못했어요'
        )
        expect(
            screen.queryByRole('link', { name: '카카오로 다시 로그인' })
        ).toBeNull()
    })

    it('하루 한도(429)를 안내한다', async () => {
        api.requestDataExport.mockRejectedValue(
            apiError(429, 'EXPORT_DAILY_LIMIT')
        )
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '내려받기 요청' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '하루에 3번까지'
        )
    })

    it('만료(410, 본문 Blob)면 안내하고 상태를 다시 받아 새 요청 버튼을 보인다', async () => {
        api.getDataExportState
            .mockResolvedValueOnce({
                data: { reauthRequired: false, latest: ready }
            })
            .mockResolvedValue({
                data: {
                    reauthRequired: false,
                    latest: { ...ready, status: 'EXPIRED' }
                }
            })
        api.downloadDataExport.mockRejectedValue(
            apiError(410, 'EXPORT_EXPIRED', true)
        )
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '파일 내려받기' })
        )
        expect((await screen.findByRole('alert')).textContent).toContain(
            '시간이 지났어요'
        )
        expect(
            await screen.findByRole('button', { name: '내려받기 요청' })
        ).toBeTruthy()
        expect(screen.getByText(/지난 요청은 만료됐어요/)).toBeTruthy()
        expect(clicked).toHaveLength(0)
    })

    it('만료 시각이 지난 READY 는 내려받기 대신 새 요청을 보인다', async () => {
        api.getDataExportState.mockResolvedValue({
            data: {
                reauthRequired: false,
                latest: { ...ready, expiresAt: '2026-11-29T14:00:00' }
            }
        })
        renderPage()
        expect(
            await screen.findByRole('button', { name: '내려받기 요청' })
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '파일 내려받기' })
        ).toBeNull()
    })
})

describe('Content-Disposition 파일 이름', () => {
    it('filename 과 filename* 를 읽는다', () => {
        expect(
            filenameOf(
                'attachment; filename="babmukdang-my-data-20261129.json"'
            )
        ).toBe('babmukdang-my-data-20261129.json')
        expect(filenameOf("attachment; filename*=UTF-8''my%20data.json")).toBe(
            'my data.json'
        )
        expect(filenameOf('')).toBeNull()
    })
})
