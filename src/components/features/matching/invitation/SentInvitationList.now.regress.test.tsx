import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { SentInvitationResponse } from '@/apis/invitation'

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
// BaseModal 은 jsdom 이 모르는 :popover-open 을 쓴다. 이 시험은 취소 창을 열지 않는다
vi.mock('@/components/modals', () => ({ BaseModal: () => null }))

import { SentInvitationList } from './SentInvitationList'

// 보낸 초대장의 남은 시간은 공용 useNow 를 쓴다(C-CL2).
// 따로 만든 훅은 화면이 다시 보일 때 갱신하지 않아, 휴대폰을 껐다 켜면 지난 마감도 '답을 기다리는 중'으로 남았다.
const kst = (ms: number) =>
    new Date(ms + 9 * 3600_000).toISOString().slice(0, 19)

afterEach(() => {
    cleanup()
    vi.useRealTimers()
})

describe('보낸 초대장 남은 시간(C-CL2)', () => {
    it('화면이 다시 보이면 지난 마감을 바로 기한 지남으로 바꾼다', () => {
        vi.useFakeTimers({ toFake: ['Date'] })
        const start = new Date('2026-12-10T03:00:00Z').getTime()
        vi.setSystemTime(start)
        const invitation: SentInvitationResponse = {
            invitationId: 1,
            inviteeId: 2,
            inviteeName: '최서연',
            status: 'PENDING',
            createdAt: kst(start - 60_000),
            expiresAt: kst(start + 30 * 60_000),
            hasMeeting: false
        }
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter>
                    <SentInvitationList invitations={[invitation]} />
                </MemoryRouter>
            </QueryClientProvider>
        )
        expect(screen.getByText(/답을 기다리는 중/)).toBeTruthy()
        // 휴대폰이 잠든 사이 마감이 지났다(1분 타이머는 돌지 않았다)
        vi.setSystemTime(start + 2 * 3600_000)
        act(() => {
            document.dispatchEvent(new Event('visibilitychange'))
        })
        expect(screen.queryByText(/답을 기다리는 중/)).toBeNull()
        expect(screen.getByText(/기한이 지났어요/)).toBeTruthy()
    })
})
