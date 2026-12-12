// C-UX12: 대기실에서 아직 준비하지 않은 친구에게만 재촉 알림을 보낸다.
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const emitWithAck = vi.fn()
const nudge = vi.fn()
let readyCount = 1
let matchType: 'announcement' | 'invitation' = 'announcement'

vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: { timeout: () => ({ emitWithAck }) },
        matchType,
        readyCount,
        participants: [
            { userId: '1', username: '나' },
            { userId: '2', username: '준비한 친구' },
            { userId: '3', username: '늦는 친구' }
        ]
    })
}))
vi.mock('@/apis/client', () => ({ client: {}, tokenSubject: () => null }))
vi.mock('@/store', () => ({
    useAuthStore: (select: (s: { userId: string }) => unknown) =>
        select({ userId: '1' })
}))
vi.mock('@/apis/meeting', async () => {
    const actual =
        await vi.importActual<typeof import('@/apis/meeting')>('@/apis/meeting')
    return { ...actual, nudgeWaitingFriends: (...a: unknown[]) => nudge(...a) }
})

import { NudgeLateFriends } from './NudgeLateFriends'

const renderAt = (path: string) =>
    render(
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path="/:kind/waiting/:roomId"
                    element={<NudgeLateFriends />}
                />
            </Routes>
        </MemoryRouter>
    )

describe('대기실 재촉 알림(C-UX12)', () => {
    beforeEach(() => {
        readyCount = 1
        matchType = 'announcement'
        emitWithAck.mockResolvedValue({ readyUserIds: ['2'] })
        nudge.mockResolvedValue({ sent: 1, waiting: 0 })
    })
    afterEach(() => {
        cleanup()
        vi.clearAllMocks()
    })

    it('준비 안 한 친구에게만 보내고 결과를 알려 준다', async () => {
        renderAt('/announcement/waiting/42')
        fireEvent.click(
            screen.getByRole('button', {
                name: '아직 안 온 친구에게 알림 보내기'
            })
        )
        expect(await screen.findByText('1명에게 알림을 보냈어요.')).toBeTruthy()
        expect(emitWithAck).toHaveBeenCalledWith('ready-users', {})
        expect(nudge).toHaveBeenCalledWith('announcement', 42, [3])
    })

    it('그룹 대기실은 group 종류와 그룹 번호로 보낸다', async () => {
        matchType = 'invitation'
        renderAt('/invitation/waiting/g7')
        fireEvent.click(
            screen.getByRole('button', {
                name: '아직 안 온 친구에게 알림 보내기'
            })
        )
        await screen.findByText('1명에게 알림을 보냈어요.')
        expect(nudge).toHaveBeenCalledWith('group', 7, [3])
    })

    it('방금 받은 친구면 5분 뒤에 다시 보낼 수 있다고 알려 준다', async () => {
        nudge.mockResolvedValue({ sent: 0, waiting: 1 })
        renderAt('/announcement/waiting/42')
        fireEvent.click(
            screen.getByRole('button', {
                name: '아직 안 온 친구에게 알림 보내기'
            })
        )
        expect(
            await screen.findByText(
                '방금 알림을 받은 친구예요. 5분 뒤에 다시 보낼 수 있어요.'
            )
        ).toBeTruthy()
    })

    it('모두 준비했으면 버튼이 없다', () => {
        readyCount = 3
        renderAt('/announcement/waiting/42')
        expect(screen.queryByRole('button')).toBeNull()
    })

    it('Socket 이 답하지 않으면 보내지 않고 다시 누르라고 한다', async () => {
        emitWithAck.mockRejectedValue(new Error('timeout'))
        renderAt('/announcement/waiting/42')
        fireEvent.click(
            screen.getByRole('button', {
                name: '아직 안 온 친구에게 알림 보내기'
            })
        )
        expect(await screen.findByRole('alert')).toBeTruthy()
        expect(nudge).not.toHaveBeenCalled()
    })
})
