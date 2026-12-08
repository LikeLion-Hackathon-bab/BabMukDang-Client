import {
    act,
    cleanup,
    fireEvent,
    screen,
    waitFor
} from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const searchMembers = vi.fn()
const sendFriendRequest = vi.fn()
const getFriendRelation = vi.fn()
const cancelFriendRequest = vi.fn()
const acceptFriendRequest = vi.fn()
const declineFriendRequest = vi.fn()
vi.mock('@/apis/friends', async importOriginal => ({
    ...(await importOriginal<typeof import('@/apis/friends')>()),
    searchMembers: (q: string) => searchMembers(q),
    sendFriendRequest: (id: number) => sendFriendRequest(id),
    getFriendRelation: (id: number) => getFriendRelation(id),
    cancelFriendRequest: (id: number) => cancelFriendRequest(id),
    acceptFriendRequest: (id: number) => acceptFriendRequest(id),
    declineFriendRequest: (id: number) => declineFriendRequest(id)
}))
// 아이콘(svg 컴포넌트)은 jsdom 에서 그릴 수 없어 비운다
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
// 친구 초대 시트는 그림·추천 코드 요청이 있어 여기서는 빈 껍데기로 둔다
vi.mock('@/components/modals/FriendInviteModal', () => ({
    FriendInviteModal: () => null
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ setTitle: vi.fn(), resetHeader: vi.fn() })
}))

import { MemberSearchPage, SEARCH_DEBOUNCE_MS } from './MemberSearchPage'
import { useNoticeStore } from '@/store/noticeStore'
import { apiError, deferred, ok, renderWithClient } from './testSupport'

const member = (
    memberId: number,
    nickname: string,
    relation: string,
    requestId: number | null = null,
    mutualFriendCount = 0
) => ({
    memberId,
    nickname,
    profileImageUrl: null,
    relation,
    requestId,
    mutualFriendCount
})

const input = () => screen.getByLabelText('이름 검색')
const type = (value: string) => fireEvent.change(input(), { target: { value } })
const wait = (ms: number) =>
    act(() => new Promise(resolve => setTimeout(resolve, ms)))

describe('회원 검색 화면', () => {
    afterEach(() => {
        cleanup()
        for (const fn of [
            searchMembers,
            sendFriendRequest,
            getFriendRelation,
            cancelFriendRequest,
            acceptFriendRequest,
            declineFriendRequest
        ])
            fn.mockReset()
        useNoticeStore.getState().clear()
    })

    it('1자는 검색하지 않고 2자 이상 안내를 보인다', async () => {
        renderWithClient(<MemberSearchPage />)
        expect(screen.getByText('이름으로 친구를 찾아보세요.')).toBeTruthy()
        type('김')
        expect(screen.getByText('2자 이상 입력해 주세요.')).toBeTruthy()
        await wait(SEARCH_DEBOUNCE_MS + 100)
        expect(searchMembers).not.toHaveBeenCalled()
        // 앞뒤 공백은 글자 수에 넣지 않는다
        type(' 김 ')
        expect(screen.getByText('2자 이상 입력해 주세요.')).toBeTruthy()
    })

    it('입력이 멈추고 300ms 뒤 한 번만 검색한다(디바운스)', async () => {
        searchMembers.mockResolvedValue(ok([]))
        renderWithClient(<MemberSearchPage />)
        type('김민')
        await wait(100)
        type('김민준')
        await wait(100)
        expect(searchMembers).not.toHaveBeenCalled()
        await wait(SEARCH_DEBOUNCE_MS)
        await waitFor(() => expect(searchMembers).toHaveBeenCalledTimes(1))
        expect(searchMembers).toHaveBeenCalledWith('김민준')
        // 결과가 없으면 이유와 다음 할 일(초대 링크)을 함께 보인다(C-UX6)
        expect(
            await screen.findByText('‘김민준’ 이름의 친구를 찾지 못했어요')
        ).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '친구 초대 링크 보내기' })
        ).toBeTruthy()
    })

    it('늦게 온 앞 검색어 응답은 화면에 나오지 않는다', async () => {
        const first = deferred<unknown>()
        const second = deferred<unknown>()
        searchMembers.mockImplementation((q: string) =>
            q === '김민' ? first.promise : second.promise
        )
        renderWithClient(<MemberSearchPage />)
        type('김민')
        await wait(SEARCH_DEBOUNCE_MS + 50)
        expect(searchMembers).toHaveBeenCalledWith('김민')
        type('김민준')
        await wait(SEARCH_DEBOUNCE_MS + 50)
        expect(searchMembers).toHaveBeenCalledWith('김민준')
        await act(async () => {
            second.resolve(ok([member(5, '김민준', 'NONE')]))
        })
        expect(await screen.findByText('김민준')).toBeTruthy()
        // 앞 검색어 응답이 이제 와도 지금 결과를 덮지 않는다
        await act(async () => {
            first.resolve(ok([member(9, '김민서', 'NONE')]))
        })
        await wait(20)
        expect(screen.queryByText('김민서')).toBeNull()
        expect(screen.getByText('김민준')).toBeTruthy()
    })

    it('관계에 따라 버튼이 다르고, 함께 아는 친구 수를 보인다', async () => {
        searchMembers.mockResolvedValue(
            ok([
                member(1, '박하나', 'NONE', null, 2),
                member(2, '박하늘', 'SENT', 11),
                member(3, '박하람', 'RECEIVED', 12),
                member(4, '박하루', 'FRIEND')
            ])
        )
        renderWithClient(<MemberSearchPage />)
        type('박하')
        expect(
            await screen.findByRole('button', {
                name: '박하나님에게 친구 요청'
            })
        ).toBeTruthy()
        expect(screen.getByText('함께 아는 친구 2명')).toBeTruthy()
        expect(
            screen.getByRole('button', {
                name: '박하늘님에게 보낸 친구 요청 취소'
            })
        ).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '박하람님의 친구 요청 수락' })
        ).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '박하람님의 친구 요청 거절' })
        ).toBeTruthy()
        // 친구는 누를 수 있는 버튼이 없다
        expect(screen.queryByRole('button', { name: /박하루/ })).toBeNull()
        expect(screen.getByText('친구')).toBeTruthy()
        // 닉네임을 누르면 친구 프로필로 간다
        expect(
            screen
                .getByRole('link', { name: '박하나 프로필 보기' })
                .getAttribute('href')
        ).toBe('/friend-profile?memberId=1')
    })

    it('친구 요청을 연속으로 눌러도 한 번만 보내고, 끝나면 요청 취소로 바뀐다', async () => {
        searchMembers
            .mockResolvedValueOnce(ok([member(1, '박하나', 'NONE')]))
            .mockResolvedValue(ok([member(1, '박하나', 'SENT', 21)]))
        const sent = deferred<unknown>()
        sendFriendRequest.mockReturnValue(sent.promise)
        renderWithClient(<MemberSearchPage />)
        type('박하')
        const button = await screen.findByRole('button', {
            name: '박하나님에게 친구 요청'
        })
        fireEvent.click(button)
        fireEvent.click(button)
        await waitFor(() =>
            expect(
                (
                    screen.getByRole('button', {
                        name: '박하나님에게 친구 요청'
                    }) as HTMLButtonElement
                ).disabled
            ).toBe(true)
        )
        fireEvent.click(button)
        expect(sendFriendRequest).toHaveBeenCalledTimes(1)
        expect(sendFriendRequest).toHaveBeenCalledWith(1)
        await act(async () => {
            sent.resolve(
                ok({ requestId: 21, status: 'PENDING', created: true })
            )
        })
        expect(
            await screen.findByRole('button', {
                name: '박하나님에게 보낸 친구 요청 취소'
            })
        ).toBeTruthy()
        expect(useNoticeStore.getState().message).toBe('친구 요청을 보냈어요.')
    })

    it('상대가 먼저 요청했으면(409 REVERSE_PENDING) 관계를 다시 받아 수락 버튼으로 바꾼다', async () => {
        // 서버는 이미 상대의 요청을 갖고 있다(다시 검색하면 RECEIVED)
        searchMembers
            .mockResolvedValueOnce(ok([member(1, '박하나', 'NONE')]))
            .mockResolvedValue(ok([member(1, '박하나', 'RECEIVED', 31)]))
        sendFriendRequest.mockRejectedValue(
            apiError(409, 'FRIEND_REQUEST_REVERSE_PENDING')
        )
        getFriendRelation.mockResolvedValue(
            ok({ memberId: 1, relation: 'RECEIVED', requestId: 31 })
        )
        acceptFriendRequest.mockResolvedValue(
            ok({ memberId: 1, relation: 'FRIEND' })
        )
        renderWithClient(<MemberSearchPage />)
        type('박하')
        fireEvent.click(
            await screen.findByRole('button', {
                name: '박하나님에게 친구 요청'
            })
        )
        const accept = await screen.findByRole('button', {
            name: '박하나님의 친구 요청 수락'
        })
        expect(getFriendRelation).toHaveBeenCalledWith(1)
        expect(useNoticeStore.getState().message).toBe(
            '상대가 먼저 친구 요청을 보냈어요. 수락하면 바로 친구가 돼요.'
        )
        // 다시 받은 요청 id 로 수락한다
        searchMembers.mockResolvedValue(ok([member(1, '박하나', 'FRIEND')]))
        fireEvent.click(accept)
        await waitFor(() =>
            expect(acceptFriendRequest).toHaveBeenCalledWith(31)
        )
        expect(await screen.findByText('친구')).toBeTruthy()
    })

    it('검색이 실패하면 다시 불러오기를 보인다', async () => {
        searchMembers.mockRejectedValue(apiError(500, 'INTERNAL'))
        renderWithClient(<MemberSearchPage />)
        type('박하')
        expect(await screen.findByText('검색하지 못했어요.')).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '다시 불러오기' })
        ).toBeTruthy()
    })
})
