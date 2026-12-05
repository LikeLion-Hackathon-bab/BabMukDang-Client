import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import type { PostResponse } from '@/apis/dto'

const seen: {
    focus?: number | null
    openRequests?: boolean
    isAdd?: boolean
} = {}
const state: {
    list: PostResponse[]
    single: { data?: PostResponse; isLoading: boolean }
    singleId?: number
} = { list: [], single: { isLoading: false } }

vi.mock('@/components', () => ({
    TabHeader: () => null,
    InvitationToggleButton: () => null,
    RecieveInvitationList: () => null,
    FriendListSection: () => null,
    AnnouncementCarousel: (p: { focusPostId?: number | null }) => {
        seen.focus = p.focusPostId
        return null
    },
    AnnouncementBottomSheet: (p: {
        openRequests?: boolean
        isAdd?: boolean
    }) => {
        seen.openRequests = p.openRequests
        seen.isAdd = p.isAdd
        return null
    }
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({
        resetHeader: () => {},
        setTitle: () => {},
        showCenterElement: () => {},
        hideLeftButton: () => {}
    })
}))
vi.mock('@/query', () => ({
    useGetAnnouncements: () => ({
        data: state.list,
        isLoading: false,
        error: null,
        refetch: () => {}
    }),
    useGetAnnouncement: (id: number | undefined) => {
        state.singleId = id
        return id ? state.single : { isLoading: false }
    }
}))
vi.mock('@/query/invitationQuery', () => ({ useGetInvitations: () => ({}) }))
vi.mock('@/query/friendsQuery', () => ({ useFriendMeals: () => ({}) }))

import { useAuthStore } from '@/store'
import { MatchingPage } from './MatchingPage'

const post = (over: Partial<PostResponse> = {}): PostResponse => ({
    postId: 7,
    author: { authorId: 1, name: '작성자', profileImageUrl: '' },
    createdAt: '2026-11-29T12:00',
    message: '밥',
    meetingAt: '2026-11-29T18:00',
    location: '정문',
    targetCount: 4,
    participants: [],
    status: 'OPEN',
    ...over
})
const open = (url: string) =>
    render(
        <MemoryRouter initialEntries={[url]}>
            <MatchingPage />
        </MemoryRouter>
    )

beforeEach(() => {
    state.list = []
    state.single = { isLoading: false }
    state.singleId = undefined
    seen.focus = undefined
    seen.openRequests = undefined
    useAuthStore.setState({ userId: '2' })
})
afterEach(cleanup)

describe('알림에서 공고로 들어오기(E2E-12)', () => {
    it('목록에 있는 공고면 그 카드로 옮기고 따로 불러오지 않는다', () => {
        state.list = [post()]
        open('/matching?tab=announcement&post=7')
        expect(seen.focus).toBe(7)
        expect(state.singleId).toBeUndefined()
        expect(screen.queryByText(/공고예요/)).toBeNull()
    })

    it('목록에 없으면 하나만 불러와 끝난 공고와 끝난 빈자리 알림을 알려 준다', () => {
        state.single = {
            isLoading: false,
            data: post({
                status: 'COMPLETED',
                subscribedByMe: true,
                subscriptionEnded: true
            })
        }
        open('/matching?tab=announcement&post=7')
        expect(state.singleId).toBe(7)
        expect(
            screen.getByText('모집이 끝난 공고예요. 빈자리 알림도 끝났어요.')
        ).toBeTruthy()
    })

    it('잘못된 post 값은 무시한다', () => {
        open('/matching?tab=announcement&post=abc')
        expect(seen.focus).toBeNull()
        expect(state.singleId).toBeUndefined()
    })

    it('신청 알림(?requests=)은 내 공고일 때만 시트를 열게 한다', () => {
        useAuthStore.setState({ userId: '1' })
        state.list = [post({ approvalRequired: true, pendingCount: 2 })]
        open('/matching?tab=announcement&requests=7')
        expect(seen.openRequests).toBe(true)
        cleanup()
        open('/matching?tab=announcement&requests=8')
        expect(seen.openRequests).toBe(false)
    })

    it('마감·만료된 내 공고의 신청 알림이면 신청을 더 받을 수 없다고 알린다(V-05)', () => {
        useAuthStore.setState({ userId: '1' })
        state.single = {
            isLoading: false,
            data: post({ status: 'CLOSED', closeReason: 'EXPIRED' })
        }
        open('/matching?tab=announcement&requests=7')
        expect(seen.openRequests).toBe(false)
        expect(state.singleId).toBe(7)
        expect(
            screen.getByText('모집이 끝난 공고라 신청을 더 받을 수 없어요.')
        ).toBeTruthy()
        cleanup()
        state.single = { isLoading: false, data: post({ status: 'CANCELED' }) }
        open('/matching?tab=announcement&requests=7')
        expect(
            screen.getByText('취소한 공고라 신청을 더 받을 수 없어요.')
        ).toBeTruthy()
    })

    it('모집 중인 내 공고의 신청 알림이면 따로 불러오거나 알리지 않는다', () => {
        useAuthStore.setState({ userId: '1' })
        state.list = [post({ approvalRequired: true })]
        open('/matching?tab=announcement&requests=7')
        expect(state.singleId).toBeUndefined()
        expect(screen.queryByText(/신청을 더 받을 수 없어요/)).toBeNull()
    })

    it('다 차서 마감된 내 공고는 내 공고 시트로 잡지 않아 새 공고를 올릴 수 있다', () => {
        useAuthStore.setState({ userId: '1' })
        state.list = [post({ status: 'CLOSED', closeReason: 'FULL' })]
        open('/matching?tab=announcement')
        expect(seen.isAdd).toBe(true)
        cleanup()
        state.list = [post({ status: 'OPEN' })]
        open('/matching?tab=announcement')
        expect(seen.isAdd).toBe(false)
    })
})
