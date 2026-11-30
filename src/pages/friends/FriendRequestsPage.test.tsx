import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const getFriendRequests = vi.fn()
const acceptFriendRequest = vi.fn()
const declineFriendRequest = vi.fn()
const cancelFriendRequest = vi.fn()
vi.mock('@/apis/friends', async importOriginal => ({
    ...(await importOriginal<typeof import('@/apis/friends')>()),
    getFriendRequests: (box: string) => getFriendRequests(box),
    acceptFriendRequest: (id: number) => acceptFriendRequest(id),
    declineFriendRequest: (id: number) => declineFriendRequest(id),
    cancelFriendRequest: (id: number) => cancelFriendRequest(id)
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})

import { FriendRequestsPage } from './FriendRequestsPage'
import { useNoticeStore } from '@/store/noticeStore'
import { apiError, ok, renderWithClient } from './testSupport'

const request = (requestId: number, memberId: number, nickname: string) => ({
    requestId,
    memberId,
    nickname,
    profileImageUrl: null,
    createdAt: '2026-11-29T10:00:00',
    mutualFriendCount: 1
})

describe('친구 요청함', () => {
    afterEach(() => {
        cleanup()
        for (const fn of [
            getFriendRequests,
            acceptFriendRequest,
            declineFriendRequest,
            cancelFriendRequest
        ])
            fn.mockReset()
        useNoticeStore.getState().clear()
    })

    it('받은 요청을 수락하면 줄이 빠지고 친구 목록 쿼리를 무효화한다', async () => {
        getFriendRequests
            .mockResolvedValueOnce(
                ok([request(7, 2, '최서연'), request(8, 3, '박지윤')])
            )
            .mockResolvedValue(ok([request(8, 3, '박지윤')]))
        acceptFriendRequest.mockResolvedValue(
            ok({ memberId: 2, relation: 'FRIEND' })
        )
        const cache = renderWithClient(
            <FriendRequestsPage />,
            '/friends/requests'
        )
        cache.setQueryData(['friends', 'meals', 'ALL'], ok([]))
        expect(getFriendRequests).toHaveBeenCalledWith('received')
        expect(
            await screen.findAllByText('함께 아는 친구 1명 · 2026.11.29')
        ).toHaveLength(2)

        fireEvent.click(
            await screen.findByRole('button', {
                name: '최서연님의 친구 요청 수락'
            })
        )
        await waitFor(() => expect(acceptFriendRequest).toHaveBeenCalledWith(7))
        await waitFor(() => expect(screen.queryByText('최서연')).toBeNull())
        expect(screen.getByText('박지윤')).toBeTruthy()
        expect(useNoticeStore.getState().message).toBe(
            '최서연님과 친구가 됐어요.'
        )
        expect(
            cache.getQueryState(['friends', 'meals', 'ALL'])?.isInvalidated
        ).toBe(true)
    })

    it('거절하면 POST decline 뒤 빈 안내를 보인다', async () => {
        getFriendRequests
            .mockResolvedValueOnce(ok([request(7, 2, '최서연')]))
            .mockResolvedValue(ok([]))
        declineFriendRequest.mockResolvedValue(undefined)
        renderWithClient(<FriendRequestsPage />, '/friends/requests')
        fireEvent.click(
            await screen.findByRole('button', {
                name: '최서연님의 친구 요청 거절'
            })
        )
        await waitFor(() =>
            expect(declineFriendRequest).toHaveBeenCalledWith(7)
        )
        expect(await screen.findByText('받은 친구 요청이 없어요.')).toBeTruthy()
        expect(acceptFriendRequest).not.toHaveBeenCalled()
        expect(useNoticeStore.getState().message).toBe(
            '친구 요청을 거절했어요.'
        )
    })

    it('보낸 요청 탭에서 취소한다', async () => {
        let sent = [request(9, 4, '이도윤')]
        getFriendRequests.mockImplementation((box: string) =>
            Promise.resolve(box === 'sent' ? ok(sent) : ok([]))
        )
        cancelFriendRequest.mockImplementation(() => {
            sent = []
            return Promise.resolve(undefined)
        })
        renderWithClient(<FriendRequestsPage />, '/friends/requests?box=sent')
        expect(
            screen
                .getByRole('tab', { name: '보낸 요청' })
                .getAttribute('aria-selected')
        ).toBe('true')
        fireEvent.click(
            await screen.findByRole('button', {
                name: '이도윤님에게 보낸 친구 요청 취소'
            })
        )
        await waitFor(() => expect(cancelFriendRequest).toHaveBeenCalledWith(9))
        await waitFor(() => expect(screen.queryByText('이도윤')).toBeNull())
        expect(useNoticeStore.getState().message).toBe(
            '친구 요청을 취소했어요.'
        )
        // 받은 요청 탭으로 바꾸면 받은 요청을 불러온다
        fireEvent.click(screen.getByRole('tab', { name: '받은 요청' }))
        expect(await screen.findByText('받은 친구 요청이 없어요.')).toBeTruthy()
        expect(getFriendRequests).toHaveBeenCalledWith('received')
    })

    it('이미 닫힌 요청(409 CLOSED)이면 안내하고 줄을 뺀 뒤 다시 받는다', async () => {
        getFriendRequests
            .mockResolvedValueOnce(ok([request(7, 2, '최서연')]))
            .mockResolvedValue(ok([]))
        acceptFriendRequest.mockRejectedValue(
            apiError(409, 'FRIEND_REQUEST_CLOSED')
        )
        renderWithClient(<FriendRequestsPage />, '/friends/requests')
        fireEvent.click(
            await screen.findByRole('button', {
                name: '최서연님의 친구 요청 수락'
            })
        )
        await waitFor(() =>
            expect(useNoticeStore.getState().message).toBe(
                '이미 처리된 친구 요청이에요.'
            )
        )
        expect(await screen.findByText('받은 친구 요청이 없어요.')).toBeTruthy()
        expect(getFriendRequests).toHaveBeenCalledTimes(2)
    })

    it('수락이 진행 중이면 같은 줄의 버튼을 막는다', async () => {
        getFriendRequests.mockResolvedValue(ok([request(7, 2, '최서연')]))
        acceptFriendRequest.mockReturnValue(new Promise(() => {}))
        renderWithClient(<FriendRequestsPage />, '/friends/requests')
        const accept = await screen.findByRole('button', {
            name: '최서연님의 친구 요청 수락'
        })
        fireEvent.click(accept)
        fireEvent.click(accept)
        await waitFor(() =>
            expect((accept as HTMLButtonElement).disabled).toBe(true)
        )
        const decline = screen.getByRole('button', {
            name: '최서연님의 친구 요청 거절'
        }) as HTMLButtonElement
        expect(decline.disabled).toBe(true)
        fireEvent.click(decline)
        expect(acceptFriendRequest).toHaveBeenCalledTimes(1)
        expect(declineFriendRequest).not.toHaveBeenCalled()
    })

    it('불러오지 못하면 다시 불러오기를 보인다', async () => {
        getFriendRequests.mockRejectedValue(apiError(500, 'INTERNAL'))
        renderWithClient(<FriendRequestsPage />, '/friends/requests')
        expect(
            await screen.findByText('받은 요청을 불러오지 못했어요.')
        ).toBeTruthy()
    })
})
