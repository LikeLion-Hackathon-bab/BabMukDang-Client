// C-QA13: 11명 대기실·완료 화면. 사진은 4칸(3명 + "+N"), 이름 줄은 같은 3명과 "외 N명".
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
    participants: [] as {
        userId: string
        username: string
        userProfileImageURL: string
    }[]
}))

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: { emit: vi.fn() },
        matchType: 'announcement',
        participants: state.participants,
        finalState: {},
        meetingAtInitial: null,
        locationInitial: null
    })
}))
vi.mock('@/apis/client', () => ({ client: {}, tokenSubject: () => null }))
vi.mock('@/store', () => ({
    useAuthStore: (select: (s: { userId: string }) => unknown) =>
        select({ userId: '1' })
}))
vi.mock('@/components', () => ({ BaseModal: () => null }))
vi.mock('@/hooks/useResolvedPlace', () => ({
    useResolvedPlace: () => ({ status: 'missing' })
}))
vi.mock('@/query', () => ({
    useGetAnnouncement: () => ({ data: undefined, isPending: false })
}))
vi.mock('@/components/features/onboarding/NudgeLateFriends', () => ({
    NudgeLateFriends: () => null
}))

import { WaitingPage } from './WaitingPage'
import { FinishPage } from './FinishPage'

const NAMES = [
    '나',
    '가은',
    '나래',
    '다솜',
    '라온',
    '마루',
    '바다',
    '사랑',
    '아라',
    '자람',
    '차오'
]
const people = (n: number) =>
    NAMES.slice(0, n).map((username, i) => ({
        userId: String(i + 1),
        username,
        userProfileImageURL: `https://cdn.example/p/${i + 1}.jpg`
    }))

const show = () =>
    render(
        <MemoryRouter>
            <WaitingPage />
        </MemoryRouter>
    )

describe('큰 모임 대기실 사진·이름(C-QA13)', () => {
    afterEach(cleanup)

    it('11명: 사진 3개와 +7, 이름은 3명과 외 7명', () => {
        state.participants = people(11)
        show()
        const list = screen.getByRole('list', { name: '참여자' })
        const items = within(list).getAllByRole('listitem')
        expect(items).toHaveLength(4)
        expect(within(list).getAllByRole('img')).toHaveLength(3)
        // 보이는 글자는 '+7', 화면 읽기 프로그램에는 '그 밖에 7명'
        expect(items[3].textContent).toBe('+7그 밖에 7명')
        expect(
            within(items[3]).getByText('+7').getAttribute('aria-hidden')
        ).toBe('true')
        expect(screen.getByText('가은, 나래, 다솜 외 7명')).toBeTruthy()
        expect(screen.getByText('11명')).toBeTruthy()
    })

    it('5명(친구 4명): 남은 수 없이 4명 모두', () => {
        state.participants = people(5)
        show()
        const list = screen.getByRole('list', { name: '참여자' })
        expect(within(list).getAllByRole('img')).toHaveLength(4)
        expect(screen.queryByText(/그 밖에/)).toBeNull()
        expect(screen.getByText('가은, 나래, 다솜, 라온')).toBeTruthy()
    })

    it('6명(친구 5명): 사진 3개와 +2', () => {
        state.participants = people(6)
        show()
        expect(screen.getByText('그 밖에 2명')).toBeTruthy()
        expect(screen.getByText('+2')).toBeTruthy()
        expect(screen.getByText('가은, 나래, 다솜 외 2명')).toBeTruthy()
    })
})

describe('큰 모임 완료 화면 사진·이름(C-QA13)', () => {
    afterEach(cleanup)

    it('11명: 대기실과 같이 사진 3개와 +7, 3명 외 7명', () => {
        state.participants = people(11)
        render(
            <MemoryRouter>
                <FinishPage />
            </MemoryRouter>
        )
        const list = screen.getByRole('list', { name: '함께하는 친구' })
        expect(within(list).getAllByRole('listitem')).toHaveLength(4)
        expect(within(list).getAllByRole('img')).toHaveLength(3)
        expect(within(list).getByText('그 밖에 7명')).toBeTruthy()
        expect(screen.getByText('가은, 나래, 다솜 외 7명')).toBeTruthy()
    })
})
