// C-UX10: 숫자를 아직 못 받았을 때 '0' 을 보이면 첫 화면에서 친구·밥약이 정말 없는 것처럼 읽힌다.
// 받기 전과 못 받았을 때는 '-'(null), 받은 뒤에만 숫자를 넘긴다.
import { cleanup, render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
    friends: undefined as unknown,
    meetings: undefined as unknown,
    challenge: undefined as unknown,
    props: null as Record<string, unknown> | null
}))

vi.mock('@/query', () => ({
    useAllFriendMeals: () => ({ data: state.friends, isError: false }),
    useGetMeetings: () => ({ data: state.meetings, error: null }),
    useGetMyProfileDetail: () => ({
        data: undefined,
        isError: false,
        refetch: vi.fn()
    }),
    useOnboardingStatus: () => ({ data: true })
}))
vi.mock('@/query/challengeQuery', () => ({
    useMyChallenge: () => ({ data: state.challenge, isError: false })
}))
vi.mock('@/hooks', () => ({
    useHeader: () => ({ hideHeader: vi.fn(), resetHeader: vi.fn() })
}))
vi.mock('@/pages/settings/useLogoutAccount', () => ({
    useLogoutAccount: () => ({ mutate: vi.fn() })
}))
vi.mock('@/components', () => ({
    FriendInviteModal: () => null,
    ProfileModal: () => null,
    ProfileSection: () => null,
    ProfileButtonSection: (p: Record<string, unknown>) => {
        state.props = p
        return null
    }
}))

import { ProfilePage } from './ProfilePage'

afterEach(() => {
    cleanup()
    state.friends = state.meetings = state.challenge = undefined
    state.props = null
})

const renderPage = () =>
    render(
        <MemoryRouter>
            <ProfilePage />
        </MemoryRouter>
    )

describe('내 밥그릇 숫자 칸', () => {
    it('불러오는 중에는 0 대신 null(-) 을 넘긴다', () => {
        renderPage()
        expect(state.props).toMatchObject({
            friends: null,
            completedMeetings: null,
            uncompletedMeetings: null,
            challengeCount: null
        })
    })

    it('받은 뒤에는 0 도 숫자로 넘긴다', () => {
        state.friends = { data: [] }
        state.meetings = [{ isCompleted: true }, { isCompleted: false }]
        state.challenge = { data: { week: { completed: 0 } } }
        renderPage()
        expect(state.props).toMatchObject({
            friends: 0,
            completedMeetings: 1,
            uncompletedMeetings: 1,
            challengeCount: 0
        })
    })
})
