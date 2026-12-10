import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

const getBlocks = vi.fn()
const unblockMember = vi.fn()
// 시험 설정에는 svgr 이 없어 그림 컴포넌트를 빈 svg 로 바꾼다(빈 화면 EmptyState 그림)
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [key, () => <svg />])
    )
})
vi.mock('@/apis/report', () => ({
    getBlocks: () => getBlocks(),
    unblockMember: (id: number) => unblockMember(id),
    blockMember: vi.fn(),
    createReport: vi.fn(),
    getMyReports: vi.fn()
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { BlockedMembersPage } from './BlockedMembersPage'

const ok = <T,>(data: T) => ({ code: 200, message: '', data })

function renderPage() {
    const cache = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false }
        }
    })
    render(
        <QueryClientProvider client={cache}>
            <BlockedMembersPage />
        </QueryClientProvider>
    )
}

describe('차단한 회원 목록', () => {
    afterEach(() => {
        cleanup()
        getBlocks.mockReset()
        unblockMember.mockReset()
    })

    it('해제를 확인하면 DELETE 뒤 목록을 다시 받아 빈 안내를 보인다', async () => {
        getBlocks
            .mockResolvedValueOnce(
                ok([
                    {
                        memberId: 3,
                        username: '박지윤',
                        profileImageUrl: null,
                        blockedAt: '2026-11-29T10:00:00'
                    }
                ])
            )
            .mockResolvedValue(ok([]))
        unblockMember.mockResolvedValue(undefined)
        renderPage()

        fireEvent.click(
            await screen.findByRole('button', { name: '박지윤님 차단 해제' })
        )
        const dialog = screen.getByRole('dialog', {
            name: '박지윤님 차단을 풀까요?'
        })
        expect(dialog).toBeTruthy()
        // 취소하면 아무것도 보내지 않는다
        fireEvent.click(screen.getByRole('button', { name: '취소' }))
        expect(unblockMember).not.toHaveBeenCalled()
        expect(screen.queryByRole('dialog')).toBeNull()

        fireEvent.click(
            screen.getByRole('button', { name: '박지윤님 차단 해제' })
        )
        fireEvent.click(screen.getByRole('button', { name: '차단 해제' }))
        await waitFor(() => expect(unblockMember).toHaveBeenCalledWith(3))
        expect(await screen.findByText('차단한 회원이 없어요.')).toBeTruthy()
        expect(getBlocks).toHaveBeenCalledTimes(2)
        expect(screen.queryByRole('dialog')).toBeNull()
    })

    it('해제에 실패하면 창 안에 알리고 목록은 그대로 둔다', async () => {
        getBlocks.mockResolvedValue(
            ok([
                {
                    memberId: 4,
                    username: '강태민',
                    profileImageUrl: null,
                    blockedAt: '2026-11-28T10:00:00'
                }
            ])
        )
        unblockMember.mockRejectedValue(new Error('network'))
        renderPage()
        fireEvent.click(
            await screen.findByRole('button', { name: '강태민님 차단 해제' })
        )
        fireEvent.click(screen.getByRole('button', { name: '차단 해제' }))
        expect((await screen.findByRole('alert')).textContent).toContain(
            '차단을 풀지 못했어요.'
        )
        expect(screen.getByText('강태민')).toBeTruthy()
    })
})
