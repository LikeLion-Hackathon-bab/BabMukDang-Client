import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AxiosError, type AxiosResponse } from 'axios'
import type { ReactNode } from 'react'
import type { PostResponse } from '@/apis/dto'

// jsdom 에는 ResizeObserver 가 없다(캐러셀이 폭을 잴 때 쓴다)
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
} as unknown as typeof ResizeObserver

vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
// BaseModal 은 jsdom 이 모르는 :popover-open 을 쓴다. 제목·설명·버튼만 그린다
vi.mock('@/components/modals/JoinCompleteModal', () => ({
    JoinCompleteModal: (p: {
        title: string
        description: string
        acceptText: string | null
        onAccept?: () => void
        busy?: boolean
    }) => (
        <div role="dialog">
            <p>{p.title}</p>
            <p>{p.description}</p>
            {p.acceptText && (
                <button
                    disabled={p.busy}
                    aria-busy={p.busy}
                    onClick={() => p.onAccept?.()}>
                    {p.acceptText}
                </button>
            )}
        </div>
    )
}))
const push = vi.hoisted(() => ({ canAsk: true }))
vi.mock('@/lib/webPushOptIn', () => ({
    enableWebPushFromUserGesture: vi.fn(async () => undefined),
    canAskWebPush: () => push.canAsk
}))
const room = vi.hoisted(() => ({
    enter: vi.fn(
        async (
            kind: string,
            id: string
        ): Promise<{ entered: true } | { entered: false; status: number }> =>
            kind && id ? { entered: true } : { entered: false, status: 409 }
    ),
    refetched: null as unknown
}))
vi.mock('@/components/features/notification/useOpenNotification', () => ({
    FINISHED_ROOM_NOTICE: '이미 끝난 대기실이에요.',
    enterWaitingRoomResult: (kind: string, id: string) => room.enter(kind, id)
}))
vi.mock('@/apis/announcement', async importOriginal => ({
    ...(await importOriginal<Record<string, unknown>>()),
    getAnnouncement: vi.fn(() =>
        room.refetched
            ? Promise.resolve({ data: room.refetched })
            : Promise.reject(new Error('offline'))
    )
}))

type Cb = ((...args: never[]) => void) | null
const m = {
    join: vi.fn(),
    joinOk: null as Cb,
    joinErr: null as Cb,
    toggle: vi.fn(),
    toggleOk: null as Cb,
    toggleErr: null as Cb,
    withdraw: vi.fn(),
    withdrawOk: null as Cb,
    decide: vi.fn(),
    decideErr: null as Cb
}
vi.mock('@/query', () => ({
    useJoinAnnouncement: (ok: Cb, err: Cb) => {
        m.joinOk = ok
        m.joinErr = err
        return { mutate: m.join, isPending: false }
    },
    useToggleSeatAlert: (ok: Cb, err: Cb) => {
        m.toggleOk = ok
        m.toggleErr = err
        return { mutate: m.toggle, isPending: false }
    },
    useWithdrawJoinRequest: (ok: Cb) => {
        m.withdrawOk = ok
        return { mutate: m.withdraw, isPending: false }
    },
    useGetJoinRequests: () => ({
        data: [
            {
                requestId: 31,
                memberId: 3,
                name: '박지수',
                profileImageUrl: null,
                requestedAt: '2026-11-29T12:00',
                bio: '조용히 먹는 편이에요',
                meetingCount: 4,
                friend: true
            }
        ],
        isLoading: false,
        isError: false
    }),
    useDecideJoinRequest: (_ok: Cb, err: Cb) => {
        m.decideErr = err
        return { mutate: m.decide, isPending: false, variables: undefined }
    }
}))

import { useAuthStore } from '@/store'
import { AnnouncementCarousel } from './AnnouncementCarousel'
import { JoinRequestList } from './JoinRequestList'

const future = (h: number) => {
    const d = new Date(Date.now() + h * 3600_000 + 9 * 3600_000)
    return d.toISOString().slice(0, 16)
}
const post = (over: Partial<PostResponse> = {}): PostResponse => ({
    postId: 7,
    author: { authorId: 1, name: '작성자', profileImageUrl: '' },
    createdAt: future(0),
    expiredAt: future(2),
    message: '밥 먹어요',
    meetingAt: future(5),
    location: '정문',
    targetCount: 4,
    participants: [],
    status: 'OPEN',
    joinedByMe: false,
    ...over
})
const wrap = (ui: ReactNode) => (
    <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
)
const httpError = (status: number, message?: string) =>
    new AxiosError('fail', String(status), undefined, undefined, {
        status,
        data: message === undefined ? {} : { message }
    } as AxiosResponse)

beforeEach(() => {
    vi.clearAllMocks()
    useAuthStore.setState({ userId: '2' })
    push.canAsk = true
    room.refetched = null
})
afterEach(cleanup)

// 빈자리 알림은 인원이 다 차서 마감된 공고에만 있다(B-10)
const fullPost = (over: Partial<PostResponse> = {}) =>
    post({ status: 'CLOSED', closeReason: 'FULL', ...over })

describe('빈자리 알림 토글(E2E-12)', () => {
    it('자리가 남은 공고에는 토글이 없다(B-10)', () => {
        render(wrap(<AnnouncementCarousel announcements={[post()]} />))
        expect(
            screen.queryByRole('button', { name: '빈자리 알림 받기' })
        ).toBeNull()
    })

    it('누르면 바로 켜진 모양이 되고 구독을 보낸다', () => {
        render(wrap(<AnnouncementCarousel announcements={[fullPost()]} />))
        const toggle = screen.getByRole('button', { name: '빈자리 알림 받기' })
        expect(toggle.getAttribute('aria-pressed')).toBe('false')
        fireEvent.click(toggle)
        expect(toggle.getAttribute('aria-pressed')).toBe('true')
        expect(m.toggle).toHaveBeenCalledWith({ postId: 7, on: true })
        act(() => (m.toggleOk as (on: boolean) => void)(true))
        expect(screen.getByText('다시 모집하면 알려 드릴게요.')).toBeTruthy()
    })

    it('언제 알림이 오는지 버튼 설명으로 적는다(FX-02)', () => {
        render(wrap(<AnnouncementCarousel announcements={[fullPost()]} />))
        const toggle = screen.getByRole('button', { name: '빈자리 알림 받기' })
        // 대기실에서 한 명만 빠질 때는 다시 모집하지 않으므로 '빈자리가 생기면'이라고 하지 않는다
        const hint = document.getElementById(
            toggle.getAttribute('aria-describedby') ?? ''
        )
        expect(hint?.textContent).toBe(
            '모집이 끝난 공고예요. 참여한 사람이 모두 나가 다시 모집하면 알려 드려요.'
        )
        // 같은 안내가 두 번 보이지 않는다
        expect(screen.getAllByText(/모두 나가 다시 모집하면/)).toHaveLength(1)
        expect(screen.queryByText(/빈자리가 생기면/)).toBeNull()
    })

    it('실패하면 되돌리고 이유를 보여 준다. "이미 구독" 409 는 켜진 채로 둔다', () => {
        render(wrap(<AnnouncementCarousel announcements={[fullPost()]} />))
        const toggle = screen.getByRole('button', { name: '빈자리 알림 받기' })
        fireEvent.click(toggle)
        act(() =>
            (m.toggleErr as (e: unknown, on: boolean) => void)(
                httpError(409, '모집이 끝난 공고입니다.'),
                true
            )
        )
        expect(toggle.getAttribute('aria-pressed')).toBe('false')
        expect(screen.getByText('모집이 끝난 공고예요.')).toBeTruthy()
        fireEvent.click(toggle)
        act(() =>
            (m.toggleErr as (e: unknown, on: boolean) => void)(
                httpError(409, '이미 알림을 구독한 공고입니다.'),
                true
            )
        )
        expect(toggle.getAttribute('aria-pressed')).toBe('true')
    })

    it('서버가 켜 둔 상태를 주면 켜짐으로 시작하고, 누르면 끈다', () => {
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[fullPost({ subscribedByMe: true })]}
                />
            )
        )
        const toggle = screen.getByRole('button', { name: '빈자리 알림 받기' })
        expect(toggle.getAttribute('aria-pressed')).toBe('true')
        fireEvent.click(toggle)
        expect(m.toggle).toHaveBeenCalledWith({ postId: 7, on: false })
    })

    it('참여한 공고에는 토글이 없다', () => {
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[fullPost({ joinedByMe: true })]}
                />
            )
        )
        expect(
            screen.queryByRole('button', { name: '빈자리 알림 받기' })
        ).toBeNull()
    })
})

describe('승인제 참여(E2E-12)', () => {
    it('신청하면 대기 중이 되고 신청 대화상자를 띄운다. 공고 구독은 만들지 않는다', () => {
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[post({ approvalRequired: true })]}
                />
            )
        )
        expect(screen.getByText('승인 후 참여')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '참여 신청' }))
        expect(m.join).toHaveBeenCalledWith(7)
        act(() =>
            (m.joinOk as (r: unknown) => void)({ data: { status: 'PENDING' } })
        )
        expect(
            screen.getByRole('button', { name: '승인 대기 중' })
        ).toBeTruthy()
        expect(screen.getByText('신청했어요!')).toBeTruthy()
        expect(
            screen.getByText('작성자가 승인하면 알림을 보내드릴게요.')
        ).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '푸시 알림 켜기' }))
        // 대기 중에는 빈자리 알림 토글 대신 신청 취소가 보인다
        expect(
            screen.queryByRole('button', { name: '빈자리 알림 받기' })
        ).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '신청 취소하기' }))
        expect(m.withdraw).toHaveBeenCalledWith(7)
        act(() => (m.withdrawOk as () => void)())
        expect(screen.getByRole('button', { name: '참여 신청' })).toBeTruthy()
    })

    it('모집 중 공고에 참여했으면 참여를 취소할 수 있다', () => {
        render(wrap(<AnnouncementCarousel announcements={[post({})]} />))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        act(() =>
            (m.joinOk as (r: unknown) => void)({ data: { status: 'JOINED' } })
        )
        expect(screen.getByRole('button', { name: '참여 완료' })).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '참여 취소하기' }))
        expect(m.withdraw).toHaveBeenCalledWith(7)
        act(() => (m.withdrawOk as () => void)())
        expect(screen.getByText('참여를 취소했어요.')).toBeTruthy()
        expect(screen.getByRole('button', { name: '참여하기' })).toBeTruthy()
    })

    it('신청한 뒤 작성자가 승인·거절하면 새로 받은 상태로 바뀐다', () => {
        const ap = (over: Partial<PostResponse>) =>
            post({ approvalRequired: true, ...over })
        const { rerender } = render(
            wrap(<AnnouncementCarousel announcements={[ap({})]} />)
        )
        fireEvent.click(screen.getByRole('button', { name: '참여 신청' }))
        act(() =>
            (m.joinOk as (r: unknown) => void)({ data: { status: 'PENDING' } })
        )
        expect(
            screen.getByRole('button', { name: '승인 대기 중' })
        ).toBeTruthy()
        rerender(
            wrap(
                <AnnouncementCarousel
                    announcements={[ap({ myRequest: 'PENDING' })]}
                />
            )
        )
        rerender(
            wrap(
                <AnnouncementCarousel
                    announcements={[ap({ myRequest: 'REJECTED' })]}
                />
            )
        )
        expect(
            screen.getByRole('button', { name: '신청이 거절됐어요' })
        ).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '신청 취소하기' })
        ).toBeNull()
        rerender(
            wrap(
                <AnnouncementCarousel
                    announcements={[ap({ myRequest: null, joinedByMe: true })]}
                />
            )
        )
        expect(screen.getByRole('button', { name: '참여 완료' })).toBeTruthy()
    })

    it('인원이 다 찬 공고는 마감으로 막고 빈자리 알림을 켤 수 있다', () => {
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[
                        post({ status: 'CLOSED', closeReason: 'FULL' })
                    ]}
                />
            )
        )
        const join = screen.getByRole('button', { name: '마감' })
        expect(join.getAttribute('aria-disabled')).toBe('true')
        expect(
            screen.getByText(
                '모집이 끝난 공고예요. 참여한 사람이 모두 나가 다시 모집하면 알려 드려요.'
            )
        ).toBeTruthy()
        fireEvent.click(
            screen.getByRole('button', { name: '빈자리 알림 받기' })
        )
        expect(m.toggle).toHaveBeenCalledWith({ postId: 7, on: true })
    })

    it('서버가 대기·거절 상태를 주면 그대로 보인다', () => {
        const { unmount } = render(
            wrap(
                <AnnouncementCarousel
                    announcements={[
                        post({ approvalRequired: true, myRequest: 'PENDING' })
                    ]}
                />
            )
        )
        expect(
            screen
                .getByRole('button', { name: '승인 대기 중' })
                .getAttribute('aria-disabled')
        ).toBe('true')
        unmount()
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[
                        post({ approvalRequired: true, myRequest: 'REJECTED' })
                    ]}
                />
            )
        )
        fireEvent.click(
            screen.getByRole('button', { name: '신청이 거절됐어요' })
        )
        expect(m.join).not.toHaveBeenCalled()
    })

    it('승인제에서 "이미 신청" 409 는 참여가 아니라 대기 중이다', () => {
        render(
            wrap(
                <AnnouncementCarousel
                    announcements={[post({ approvalRequired: true })]}
                />
            )
        )
        fireEvent.click(screen.getByRole('button', { name: '참여 신청' }))
        act(() =>
            (m.joinErr as (e: unknown) => void)(
                httpError(409, '이미 신청한 공고입니다.')
            )
        )
        expect(
            screen.getByRole('button', { name: '승인 대기 중' })
        ).toBeTruthy()
    })

    it('바로 참여 공고는 예전처럼 참여 완료와 참여 대화상자', () => {
        render(wrap(<AnnouncementCarousel announcements={[post()]} />))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        act(() => (m.joinOk as (r: unknown) => void)(undefined))
        expect(screen.getByRole('button', { name: '참여 완료' })).toBeTruthy()
        expect(screen.getByText('참여했어요!')).toBeTruthy()
    })
})

describe('참가 신청 목록(작성자, E2E-12)', () => {
    it('승인·거절을 보내고, 서버 409 사유를 화면 문구로 보여 준다', () => {
        useAuthStore.setState({ userId: '1' })
        render(
            wrap(
                <JoinRequestList
                    announcement={post({
                        approvalRequired: true,
                        pendingCount: 1
                    })}
                />
            )
        )
        expect(
            screen.getByRole('heading', { name: '참가 신청 1' })
        ).toBeTruthy()
        // 고르기 쉽게 지난 밥약 수·소개·친구 표시를 보인다(N-B7)
        expect(screen.getByText('밥약 4번 · 조용히 먹는 편이에요')).toBeTruthy()
        expect(screen.getByText('친구')).toBeTruthy()
        fireEvent.click(
            screen.getByRole('button', { name: '박지수님 신청 승인' })
        )
        expect(m.decide.mock.calls[0][0]).toEqual({
            announcementId: 7,
            requestId: 31,
            decision: 'approve'
        })
        act(() =>
            (m.decideErr as (e: unknown) => void)(
                httpError(409, '마감되었거나 인원이 가득 찬 공고입니다.')
            )
        )
        expect(
            screen.getByText(
                '모집이 끝났거나 자리가 다 찼어요. 다른 공고를 둘러보세요.'
            )
        ).toBeTruthy()
        fireEvent.click(
            screen.getByRole('button', { name: '박지수님 신청 거절' })
        )
        expect(m.decide.mock.calls[1][0].decision).toBe('reject')
    })

    it('모집이 끝난 공고는 승인 버튼을 막는다', () => {
        render(
            wrap(
                <JoinRequestList
                    announcement={post({
                        approvalRequired: true,
                        status: 'CLOSED'
                    })}
                />
            )
        )
        expect(
            screen.getByText('모집이 끝나 더는 승인할 수 없어요.')
        ).toBeTruthy()
        expect(
            (
                screen.getByRole('button', {
                    name: '박지수님 신청 승인'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
    })
})

describe('참여 완료 다음 할 일(B-09)', () => {
    const person = { name: '최서연', profileImageUrl: '' }
    const renderJoin = (announcement: PostResponse) =>
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter initialEntries={['/matching']}>
                    <Routes>
                        <Route
                            path="/matching"
                            element={
                                <AnnouncementCarousel
                                    announcements={[announcement]}
                                />
                            }
                        />
                        <Route
                            path="/announcement/waiting/:id"
                            element={<p>대기실 화면</p>}
                        />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
    const joinNow = () => {
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        act(() =>
            (m.joinOk as (r: unknown) => void)({ data: { status: 'JOINED' } })
        )
    }

    it('마지막 자리로 보이면 서버 확인 전까지 입장 버튼을 막는다', async () => {
        room.refetched = post({
            status: 'CLOSED',
            closeReason: 'FULL',
            participants: [person, person]
        })
        renderJoin(post({ targetCount: 2, participants: [person] }))
        joinNow()
        const wait = screen.getByRole('button', {
            name: '대기실 확인 중…'
        }) as HTMLButtonElement
        expect(wait.disabled).toBe(true)
        expect(wait.getAttribute('aria-busy')).toBe('true')
        expect(screen.queryByText('모집 완료!')).toBeNull()
        await act(async () => {})
        expect(screen.getByText('모집 완료!')).toBeTruthy()
        expect(
            (
                screen.getByRole('button', {
                    name: '대기실 입장하기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false)
    })

    it('다시 받은 공고가 아직 모집 중이면 모집 완료로 바꾸지 않는다', async () => {
        room.refetched = post({ targetCount: 2, participants: [person] })
        renderJoin(post({ targetCount: 2, participants: [person] }))
        await act(async () => joinNow())
        expect(screen.getByText('참여했어요!')).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '대기실 입장하기' })
        ).toBeNull()
    })

    it('입장 API 가 404 면 내 밥약으로 보내지 않고 아직 모집 중이라고 알린다', async () => {
        room.enter.mockResolvedValueOnce({ entered: false, status: 404 })
        renderJoin(post({ targetCount: 2, participants: [person] }))
        await act(async () => joinNow())
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: '대기실 입장하기' })
            )
        })
        expect(
            screen.getByText(
                '아직 모집 중이에요. 자리가 다 차면 알림으로 알려 드릴게요.'
            )
        ).toBeTruthy()
        expect(screen.queryByText('대기실 화면')).toBeNull()
    })

    it('마지막 자리를 채우면 모집 완료와 대기실 입장하기. 누르면 알림함과 같이 입장 API 뒤 대기실로 간다', async () => {
        renderJoin(post({ targetCount: 2, participants: [person] }))
        // 서버 확인이 실패하면(망 오류) 참여 전 인원으로 정한 값을 쓴다
        await act(async () => joinNow())
        expect(screen.getByText('모집 완료!')).toBeTruthy()
        expect(screen.getByText('대기실에서 약속을 정해요.')).toBeTruthy()
        await act(async () => {
            fireEvent.click(
                screen.getByRole('button', { name: '대기실 입장하기' })
            )
        })
        expect(room.enter).toHaveBeenCalledWith('announcement', '7')
        expect(screen.getByText('대기실 화면')).toBeTruthy()
    })

    it('참여 전 목록이 낡았어도 다시 받은 공고가 마감(FULL)이면 모집 완료로 바꾼다', async () => {
        room.refetched = post({
            status: 'CLOSED',
            closeReason: 'FULL',
            participants: [person, person, person]
        })
        renderJoin(post({ targetCount: 4, participants: [person] }))
        await act(async () => joinNow())
        expect(screen.getByText('모집 완료!')).toBeTruthy()
    })

    it('자리가 남으면 참여했어요. 푸시 권한을 물을 수 있을 때만 푸시 알림 켜기', () => {
        renderJoin(post({ targetCount: 4, participants: [person] }))
        joinNow()
        expect(screen.getByText('참여했어요!')).toBeTruthy()
        expect(
            screen.getByRole('button', { name: '푸시 알림 켜기' })
        ).toBeTruthy()
        expect(screen.queryByRole('button', { name: '알림 받기' })).toBeNull()
    })

    it('이미 푸시를 허용했으면(물을 수 없으면) 푸시 버튼 대신 확인으로 닫는다', () => {
        push.canAsk = false
        renderJoin(post({ targetCount: 4, participants: [person] }))
        joinNow()
        expect(screen.getByText('참여했어요!')).toBeTruthy()
        expect(
            screen.queryByRole('button', { name: '푸시 알림 켜기' })
        ).toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '확인' }))
        expect(screen.queryByText('참여했어요!')).toBeNull()
    })
})
