// C-05: 대기실·완료 화면에서 이름이 같은 참여자는 구분 번호로 가린다.
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { memberTag } from '@/lib/memberTag'

const participants = [
    { userId: '1', username: '김민준' },
    { userId: '2', username: '이서연' },
    { userId: '3', username: '이서연' }
]

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: { emit: vi.fn() },
        matchType: 'invitation',
        participants,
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

import { WaitingPage } from './WaitingPage'
import { FinishPage } from './FinishPage'

const expected = `이서연 ${memberTag(2)}, 이서연 ${memberTag(3)}`

describe('같은 이름 참여자 구분(C-05)', () => {
    afterEach(cleanup)

    it('대기실 이름 줄에 구분 번호를 붙인다', () => {
        render(
            <MemoryRouter>
                <WaitingPage />
            </MemoryRouter>
        )
        expect(screen.getByText(expected)).toBeTruthy()
    })

    it('완료 화면 이름 줄에 구분 번호를 붙인다', () => {
        render(
            <MemoryRouter>
                <FinishPage />
            </MemoryRouter>
        )
        expect(screen.getByText(expected)).toBeTruthy()
    })
})
