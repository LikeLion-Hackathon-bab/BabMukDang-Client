// 안정성 회귀 시험: 소켓 리스너 재등록·해제(6), 전역 오류 경계(7), 초대장 중복 클릭(8), 댓글 실패 안내(9)
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'

type Handler = (...args: unknown[]) => void
class FakeSocket {
    handlers = new Map<string, Set<Handler>>()
    connected = true
    on(event: string, fn: Handler) {
        if (!this.handlers.has(event)) this.handlers.set(event, new Set())
        this.handlers.get(event)!.add(fn)
        return this
    }
    off(event: string, fn?: Handler) {
        if (fn) this.handlers.get(event)?.delete(fn)
        else this.handlers.delete(event)
        return this
    }
    emit = vi.fn()
    count(event: string) {
        return this.handlers.get(event)?.size ?? 0
    }
    fire(event: string, data: unknown) {
        this.handlers.get(event)?.forEach(fn => fn(data))
    }
}

const socketState: { socket: FakeSocket | null; initialState: unknown } = {
    socket: null,
    initialState: null
}
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        ...socketState,
        matchType: 'announcement',
        withSeq: <T,>(p: T) => p
    })
}))
vi.mock('@/hooks', () => ({
    useKakaoMap: () => ({
        isLoaded: false,
        kakao: null,
        createPlaces: () => null
    }),
    useResolvedPlaces: (refs: unknown[]) => refs.map(() => undefined),
    useHeader: () => ({ setTitle: () => {}, resetHeader: () => {} }),
    useBottomNav: () => ({ hideBottomNav: () => {}, resetBottomNav: () => {} }),
    useCarousel: () => ({
        containerRef: { current: null },
        cardRef: { current: null },
        translateX: 0,
        currentIndex: 0,
        isDragging: false,
        handleCardClick: () => {}
    })
}))
vi.mock('@/assets/graphics', () => ({
    CardPlateGraphic: () => <svg />,
    CardBobGraphic: () => <svg />,
    CardGiftboxGraphic: () => <svg />,
    CardMailGraphic: () => <svg />
}))
// 아이콘은 svg 주소 import 라 jsdom 에서 그릴 수 없다. 어떤 이름이든 빈 svg 로.
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(
        Object.keys(actual).map(key => [key, () => <svg />])
    )
})
vi.mock('@/lib/webPushOptIn', () => ({
    enableWebPushFromUserGesture: vi.fn(async () => undefined),
    canAskWebPush: () => true
}))
// 참여 뒤 공고를 다시 받아 모집 완료인지 맞춘다(B-09). 시험에서는 받지 못한 것으로 두고 참여 전 인원으로 정한다
vi.mock('@/apis/announcement', async importOriginal => ({
    ...(await importOriginal<Record<string, unknown>>()),
    getAnnouncement: vi.fn(() => Promise.reject(new Error('offline')))
}))
vi.mock('@/lib', () => ({ buildCommentTree: (c: unknown[]) => c }))
vi.mock('@/components', () => ({
    KakaoMap: () => <div />,
    SearchInput: () => <div />,
    LocationCadidateItem: ({ location }: { location: { label: string } }) => (
        <div>{location.label}</div>
    ),
    RestaurantCard: ({
        restaurant
    }: {
        restaurant: { place_name: string; selectUsers: string[] }
    }) => (
        <div>
            {restaurant.place_name}:{restaurant.selectUsers.join(',')}
        </div>
    ),
    InvitationCard: ({
        editText,
        editDisabled
    }: {
        editText: string
        editDisabled?: boolean
    }) => (
        <button
            type="button"
            disabled={editDisabled}>
            {editText}
        </button>
    ),
    PostCard: () => <div />,
    // BaseModal 처럼 주 버튼(onAccept)으로 닫으면 onClose 없이 스스로 숨는다.
    // 다시 보이려면 새로 마운트돼야 한다.
    JoinCompleteModal: function MockJoinCompleteModal({
        title,
        acceptText,
        onAccept
    }: {
        title: string
        acceptText: string
        onAccept?: () => void
    }) {
        const [hidden, setHidden] = useState(false)
        if (hidden) return null
        return (
            <div role="dialog">
                {title}
                <button
                    onClick={() => {
                        onAccept?.()
                        setHidden(true)
                    }}>
                    {acceptText}
                </button>
            </div>
        )
    },
    CommentList: ({
        onClickReply
    }: {
        onClickReply: (id: number, name: string) => void
    }) => (
        <button
            type="button"
            onClick={() => onClickReply(7, '최서연')}>
            최서연님에게 답글 달기
        </button>
    ),
    ChatInput: ({
        newMessage,
        setNewMessage,
        handleKeyPress,
        handleSendMessage
    }: {
        newMessage: string
        setNewMessage: (v: string) => void
        handleKeyPress: (e: unknown) => void
        handleSendMessage: () => void
    }) => (
        <>
            <input
                aria-label="댓글"
                value={newMessage}
                onChange={e => setNewMessage(e.target.value)}
                onKeyDown={handleKeyPress}
            />
            <button onClick={handleSendMessage}>보내기</button>
        </>
    )
}))

// components 안쪽 파일은 직접 경로로 가져온다(CQ-14). 위 가짜를 그 경로에도 그대로 쓴다
vi.mock('@/components/modals/JoinCompleteModal', async () => ({
    JoinCompleteModal: (await import('@/components')).JoinCompleteModal
}))
vi.mock('@/components/shared/ChatInput', async () => ({
    ChatInput: (await import('@/components')).ChatInput
}))
vi.mock('@/components/shared/SearchInput', async () => ({
    SearchInput: (await import('@/components')).SearchInput
}))

const invitationMocks: {
    accept: ReturnType<typeof vi.fn>
    reject: ReturnType<typeof vi.fn>
    acceptPending: boolean
    acceptHookOnError: ((e: unknown) => void) | undefined
    list: { invitationId: number; inviterName: string; message: string }[]
} = {
    accept: vi.fn(),
    reject: vi.fn(),
    acceptPending: false,
    acceptHookOnError: undefined,
    list: [{ invitationId: 7, inviterName: '친구2', message: '같이 밥 먹자' }]
}
const sendMocks: {
    send: ReturnType<typeof vi.fn>
    isPending: boolean
    isSuccess: boolean
    onSuccess?: () => void
} = { send: vi.fn(), isPending: false, isSuccess: false }
vi.mock('@/query/friendsQuery', () => ({
    useFriendMeals: () => ({ data: { data: [] }, isLoading: false })
}))
vi.mock('@/query/invitationQuery', () => ({
    useSendInvitation: (opts: { onSuccess: () => void }) => ({
        ...((sendMocks.onSuccess = opts.onSuccess), {}),
        mutate: sendMocks.send,
        isPending: sendMocks.isPending,
        isSuccess: sendMocks.isSuccess
    }),
    // 그룹 초대(TimeToEat #399). 1:1 보내기 시험에서는 쓰지 않는다
    useSendGroupInvitation: () => ({
        mutate: vi.fn(),
        isPending: false,
        isSuccess: false
    }),
    useGetInvitations: () => ({
        data: { data: invitationMocks.list },
        isLoading: false
    }),
    // 초대장 한 건(TimeToEat #344). 목록에 있는 id만 받은 대기 중 초대로, 나머지는 404
    useGetInvitation: (id: number) => {
        const found = invitationMocks.list.find(i => i.invitationId === id)
        return found
            ? {
                  data: {
                      data: {
                          ...found,
                          role: 'RECEIVED',
                          inviterId: 2,
                          inviteeId: 1,
                          inviteeName: '나',
                          status: 'PENDING',
                          createdAt: '2026-11-29T12:00:00',
                          expiresAt: '2999-12-31T23:59:00',
                          hasMeeting: false
                      }
                  },
                  isLoading: false,
                  isError: false,
                  error: null
              }
            : {
                  data: undefined,
                  isLoading: false,
                  isError: true,
                  error: new AxiosError(
                      'not found',
                      'ERR_BAD_REQUEST',
                      undefined,
                      undefined,
                      {
                          status: 404,
                          statusText: 'Not Found',
                          headers: {},
                          config: {} as never,
                          data: {}
                      }
                  ),
                  refetch: vi.fn()
              }
    },
    useCancelInvitation: () => ({ mutate: vi.fn(), isPending: false }),
    useAcceptInvitation: (o?: { onError?: (e: unknown) => void }) => {
        invitationMocks.acceptHookOnError = o?.onError
        return {
            mutate: invitationMocks.accept,
            isPending: invitationMocks.acceptPending
        }
    },
    useRejectInvitation: () => ({
        mutate: invitationMocks.reject,
        isPending: false
    })
}))

const commentMocks: {
    send: ReturnType<typeof vi.fn>
    hookOnError: (() => void) | null
    pending: boolean
} = { send: vi.fn(), hookOnError: null, pending: false }
const NO_COMMENTS: unknown[] = []
const refetchComments = vi.fn()
const joinMocks: {
    join: ReturnType<typeof vi.fn>
    onSuccess: (() => void) | null
    onError: ((e: unknown) => void) | null
} = { join: vi.fn(), onSuccess: null, onError: null }
vi.mock('@/query', () => ({
    // 게시물 화면 ⋯ 메뉴의 "태그에서 나 빼기"(C-POST1)
    useArticleTags: () => ({ data: undefined }),
    useArticleTagAction: () => ({ mutate: vi.fn(), isPending: false }),
    useJoinAnnouncement: (
        onSuccess: () => void,
        onError: (e: unknown) => void
    ) => {
        joinMocks.onSuccess = onSuccess
        joinMocks.onError = onError
        return { mutate: joinMocks.join, isPending: false, isSuccess: false }
    },
    useToggleSeatAlert: () => ({ mutate: vi.fn(), isPending: false }),
    useWithdrawJoinRequest: () => ({ mutate: vi.fn(), isPending: false }),
    useCommentArticle: (_s: () => void, onError: () => void) => {
        commentMocks.hookOnError = onError
        return { mutate: commentMocks.send, isPending: commentMocks.pending }
    },
    useDeleteArticleComment: () => ({ mutate: vi.fn(), isPending: false }),
    useUpdateArticleComment: () => ({ mutateAsync: vi.fn() }),
    useGetArticleComments: () => ({
        data: NO_COMMENTS,
        refetch: refetchComments
    }),
    useGetArticle: () => ({ data: undefined })
}))

const demoMocks = {
    login: vi.fn(),
    unregister: vi.fn(async () => undefined)
}
vi.mock('@/apis/auth', () => ({
    DEMO_ACCOUNTS: [
        { account: 1, name: '김민준' },
        { account: 2, name: '최서연' }
    ],
    demoLogin: (...args: unknown[]) => demoMocks.login(...args),
    demoLoginErrorMessage: () => '시연 로그인에 실패했어요.'
}))
vi.mock('@/apis/push', () => ({
    unregisterPushTokenBeforeLogout: () => demoMocks.unregister()
}))

import { LocationSelectionPage } from './match-onboarding/LocationSelectionPage'
import { RestaurantPage } from './match-onboarding/RestaurantPage'
import { ReadInvitationPage } from './match/ReadInvitationPage'
import { CommentPage } from './home/CommentPage'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'
import { AnnouncementCarousel } from '@/components/features/matching/announcement/AnnouncementCarousel'
import { SendInvitationPage } from './match/SendInvitationPage'
import { useNoticeStore } from '@/store/noticeStore'
import { AxiosError } from 'axios'
import type { PostResponse } from '@/apis/dto'
import { DemoLoginSheet } from './register/DemoLoginSheet'
import { useAuthStore } from '@/store'

const wrap = (ui: ReactNode, path = '/', route = '/') => (
    <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[path]}>
            <Routes>
                <Route
                    path={route}
                    element={ui}
                />
                <Route
                    path="*"
                    element={<div>다른 화면</div>}
                />
            </Routes>
        </MemoryRouter>
    </QueryClientProvider>
)

beforeEach(() => {
    socketState.socket = null
    socketState.initialState = null
    vi.clearAllMocks()
})
afterEach(cleanup)

describe('(6) 단계 화면 소켓 리스너', () => {
    it.each([
        ['위치', LocationSelectionPage, 'location-candidate-added'],
        ['식당', RestaurantPage, 'restaurant-pick-updated']
    ] as const)(
        '%s: 소켓이 바뀌면 새 소켓에 다시 붙고 이전 소켓·언마운트에서는 뗀다',
        (_n, Page, event) => {
            const first = new FakeSocket()
            socketState.socket = first
            const view = render(wrap(<Page />))
            expect(first.count(event)).toBe(1)
            const second = new FakeSocket()
            socketState.socket = second
            view.rerender(wrap(<Page />))
            expect(first.count(event)).toBe(0)
            expect(second.count(event)).toBe(1)
            view.rerender(wrap(<Page />))
            expect(second.count(event)).toBe(1)
            view.unmount()
            expect(second.count(event)).toBe(0)
        }
    )

    it('위치: 처음에 소켓이 없다가 생겨도 갱신을 받는다', () => {
        const view = render(wrap(<LocationSelectionPage />))
        const s = new FakeSocket()
        socketState.socket = s
        view.rerender(wrap(<LocationSelectionPage />))
        act(() =>
            s.fire('location-candidate-added', [
                { id: 'c1', label: '검증로 앞', ref: { lat: 37, lng: 127 } }
            ])
        )
        expect(screen.getByText('검증로 앞')).toBeTruthy()
    })

    it('식당: 방송받은 선택이 카드에 반영된다', () => {
        const s = new FakeSocket()
        socketState.socket = s
        socketState.initialState = {
            stage: 'restaurant',
            initialState: {
                initialRestaurants: [{ id: 'r1', place_name: '확정 초밥집' }],
                restaurantUserList: []
            }
        }
        render(wrap(<RestaurantPage />))
        act(() =>
            s.fire('restaurant-pick-updated', [
                { restaurantId: 'r1', userId: '3' }
            ])
        )
        expect(screen.getByText('확정 초밥집:3')).toBeTruthy()
    })

    it('식당: 검색 실패(searchFailed)면 빈 목록 대신 안내를 보인다', () => {
        socketState.socket = new FakeSocket()
        socketState.initialState = {
            stage: 'restaurant',
            initialState: {
                initialRestaurants: [],
                restaurantUserList: [],
                searchFailed: true
            }
        }
        render(wrap(<RestaurantPage />))
        expect(screen.getByRole('alert').textContent).toBe(
            '식당을 찾지 못했어요. 다시 검색해 주세요.'
        )
    })
})

describe('(7) 전역 오류 경계', () => {
    it('렌더 예외가 나면 복구 화면과 새로고침 버튼을 보인다', () => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
        const Boom = () => {
            throw new Error('null.map')
        }
        render(
            <ErrorBoundary>
                <Boom />
            </ErrorBoundary>
        )
        expect(screen.getByRole('alert').textContent).toContain(
            '화면을 불러오지 못했어요'
        )
        expect(
            screen.getByRole('button', { name: '새로고침하기' })
        ).toBeTruthy()
        expect(screen.getByRole('button', { name: '홈으로 가기' })).toBeTruthy()
        spy.mockRestore()
    })
})

describe('(8) 초대장 수락·거절 중복 방지', () => {
    const page = () =>
        wrap(
            <ReadInvitationPage />,
            '/read-invitation/7',
            '/read-invitation/:invitationId'
        )

    it('같은 순간 연타·수락 후 거절은 요청 1건만 보낸다', () => {
        render(page())
        const accept = screen.getByRole('button', { name: '수락하기' })
        fireEvent.click(accept)
        fireEvent.click(accept)
        fireEvent.click(screen.getByRole('button', { name: '거절하기' }))
        expect(invitationMocks.accept).toHaveBeenCalledTimes(1)
        expect(invitationMocks.reject).not.toHaveBeenCalled()
    })

    it('이미 참여한 뒤에도 버튼이 초점을 받아 대화상자를 닫으면 초점이 돌아온다(A3)', () => {
        render(wrap(<AnnouncementCarousel announcements={[lastSeat()]} />))
        const button = screen.getByRole('button', { name: '참여하기' })
        button.focus()
        fireEvent.click(button)
        act(() =>
            joinMocks.onError?.(
                new AxiosError(
                    'conflict',
                    'ERR_BAD_REQUEST',
                    undefined,
                    undefined,
                    {
                        status: 409,
                        statusText: 'Conflict',
                        headers: {},
                        config: {} as never,
                        data: { message: '이미 신청한 공고입니다.' }
                    }
                )
            )
        )
        const done = screen.getByRole('button', { name: '참여 완료' })
        expect(done.getAttribute('aria-disabled')).toBe('true')
        expect((done as HTMLButtonElement).disabled).toBe(false)
        expect(document.activeElement).toBe(done)
        fireEvent.click(done)
        expect(joinMocks.join).toHaveBeenCalledTimes(1)
    })

    it('실패하면 다시 누를 수 있다', () => {
        render(page())
        fireEvent.click(screen.getByRole('button', { name: '수락하기' }))
        const opts = invitationMocks.accept.mock.calls[0][1] as {
            onError: () => void
        }
        act(() => opts.onError())
        fireEvent.click(screen.getByRole('button', { name: '수락하기' }))
        expect(invitationMocks.accept).toHaveBeenCalledTimes(2)
    })

    it('그룹 초대를 수락할 수 없으면 안내를 보이고 거절은 남긴다', () => {
        render(page())
        fireEvent.click(screen.getByRole('button', { name: '수락하기' }))
        const opts = invitationMocks.accept.mock.calls[0][1] as {
            onError: () => void
        }
        act(() => {
            opts.onError()
            invitationMocks.acceptHookOnError?.(
                new AxiosError(
                    'conflict',
                    'ERR_BAD_REQUEST',
                    undefined,
                    undefined,
                    {
                        status: 409,
                        statusText: 'Conflict',
                        headers: {},
                        config: {} as never,
                        data: {
                            code: 'INVITATION_GROUP_UNAVAILABLE',
                            message: '이 그룹 초대는 수락할 수 없어요.'
                        }
                    }
                )
            )
        })
        expect(
            screen.getByText(
                '이 그룹 초대는 수락할 수 없어요. 거절만 할 수 있어요.'
            )
        ).toBeTruthy()
        expect(screen.getByRole('button', { name: '거절하기' })).toBeTruthy()
    })

    it('요청 중이거나 초대장이 없으면 버튼을 막는다', () => {
        invitationMocks.acceptPending = true
        render(page())
        expect(
            (
                screen.getByRole('button', {
                    name: '수락하는 중…'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
        expect(
            (
                screen.getByRole('button', {
                    name: '거절하기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
        invitationMocks.acceptPending = false
        cleanup()
        render(
            wrap(
                <ReadInvitationPage />,
                '/read-invitation/999',
                '/read-invitation/:invitationId'
            )
        )
        // 없는 초대장은 안내만 보이고 누를 버튼을 그리지 않는다
        expect(screen.getByText('초대장을 찾을 수 없어요.')).toBeTruthy()
        // 취소된 초대장은 상태와 함께 오므로 이유에 '취소'를 말하지 않는다
        expect(
            screen.getByText(
                '나에게 온 초대장이 아니거나 주소가 잘못됐을 수 있어요.'
            )
        ).toBeTruthy()
        expect(screen.queryByRole('button', { name: '수락하기' })).toBeNull()
        // 빈 초대장 카드("from.")도 그리지 않는다(C-UX4)
        expect(screen.queryByText(/^from\./)).toBeNull()
    })
})

describe('(9) 댓글 전송 실패', () => {
    const page = () => wrap(<CommentPage />, '/post/5', '/post/:postId')
    afterEach(() => {
        commentMocks.pending = false
    })

    it('보내는 동안 글을 남겨 두고, 실패하면 토스트와 함께 글이 그대로 남는다(FL-07)', () => {
        render(page())
        const input = screen.getByLabelText('댓글 입력') as HTMLInputElement
        fireEvent.change(input, { target: { value: '맛있어 보여요' } })
        fireEvent.click(screen.getByRole('button', { name: '댓글 보내기' }))
        expect(commentMocks.send).toHaveBeenCalledTimes(1)
        expect(input.value).toBe('맛있어 보여요')
        act(() => {
            commentMocks.hookOnError!()
        })
        expect(screen.getByText(/댓글을 남기지 못했어요/)).toBeTruthy()
        expect(input.value).toBe('맛있어 보여요')
    })

    it('성공하면 입력칸을 비운다', () => {
        render(page())
        const input = screen.getByLabelText('댓글 입력') as HTMLInputElement
        fireEvent.change(input, { target: { value: '맛있어 보여요' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        const opts = commentMocks.send.mock.calls[0][1] as {
            onSuccess: () => void
        }
        act(() => opts.onSuccess())
        expect(input.value).toBe('')
    })

    it('보내는 중에는 잠그고 표시하며 두 번째 전송을 막는다(FL-07)', () => {
        commentMocks.pending = true
        render(page())
        const input = screen.getByLabelText('댓글 입력') as HTMLInputElement
        expect(input.readOnly).toBe(true)
        const btn = screen.getByRole('button', { name: '댓글 보내는 중' })
        expect(btn.getAttribute('aria-disabled')).toBe('true')
        fireEvent.click(btn)
        expect(commentMocks.send).not.toHaveBeenCalled()
    })

    it('빈 글과 한글 조합 중 Enter는 보내지 않는다', () => {
        render(page())
        const input = screen.getByLabelText('댓글 입력')
        expect(input.getAttribute('enterkeyhint')).toBe('send')
        fireEvent.click(screen.getByRole('button', { name: '댓글 보내기' }))
        fireEvent.change(input, { target: { value: '   ' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.change(input, { target: { value: '맛있' } })
        fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
        expect(commentMocks.send).not.toHaveBeenCalled()
        fireEvent.keyDown(input, { key: 'Enter' })
        expect(commentMocks.send).toHaveBeenCalledTimes(1)
    })

    it('답글을 누르면 대상이 보이고 초점이 옮겨 가며, 지우기로 대상이 풀린다(AX-02)', () => {
        render(page())
        fireEvent.click(screen.getByText('최서연님에게 답글 달기'))
        const input = screen.getByLabelText('답글 입력') as HTMLInputElement
        expect(document.activeElement).toBe(input)
        expect(input.value).toBe('@최서연 ')
        expect(screen.getByText('최서연님에게 답글 다는 중')).toBeTruthy()
        fireEvent.click(screen.getByRole('button', { name: '입력 지우기' }))
        expect(screen.queryByText('최서연님에게 답글 다는 중')).toBeNull()
        const plain = screen.getByLabelText('댓글 입력')
        fireEvent.change(plain, { target: { value: '그냥 새 댓글' } })
        fireEvent.keyDown(plain, { key: 'Enter' })
        const vars = commentMocks.send.mock.calls[0][0] as {
            comment: { parentCommentId?: number }
        }
        expect(vars.comment.parentCommentId).toBeUndefined()
    })

    it('답글 취소는 넣어 준 @이름만 지우고 쓴 글은 남긴다', () => {
        render(page())
        fireEvent.click(screen.getByText('최서연님에게 답글 달기'))
        const input = screen.getByLabelText('답글 입력') as HTMLInputElement
        fireEvent.change(input, { target: { value: '@최서연 고마워요' } })
        fireEvent.click(screen.getByRole('button', { name: '답글 취소' }))
        expect(input.value).toBe('고마워요')
        fireEvent.keyDown(input, { key: 'Enter' })
        const vars = commentMocks.send.mock.calls[0][0] as {
            comment: { parentCommentId?: number }
        }
        expect(vars.comment.parentCommentId).toBeUndefined()
    })

    it('500자로 막고 400자부터 남은 글자를 보여 준다(AX-07)', () => {
        render(page())
        const input = screen.getByLabelText('댓글 입력') as HTMLInputElement
        expect(input.maxLength).toBe(500)
        fireEvent.change(input, { target: { value: 'a'.repeat(399) } })
        expect(screen.queryByText(/자 남았어요/)).toBeNull()
        fireEvent.change(input, { target: { value: 'a'.repeat(420) } })
        expect(screen.getByText('80자 남았어요')).toBeTruthy()
        fireEvent.change(input, { target: { value: 'a'.repeat(500) } })
        expect(screen.getByText('500자까지 쓸 수 있어요')).toBeTruthy()
    })
})

const in1h = () => {
    // 서버 KST 벽시계(오프셋 없음)로 1시간 뒤
    const d = new Date(Date.now() + 60 * 60 * 1000 + 9 * 60 * 60 * 1000)
    return d.toISOString().slice(0, 19)
}
const lastSeat = (): PostResponse => ({
    postId: 1,
    message: '함께 점심 먹어요',
    meetingAt: '2027-01-02T13:00:00',
    location: '검증로',
    targetCount: 2,
    author: { authorId: 99, name: '김민준', profileImageUrl: '' },
    createdAt: in1h(),
    expiredAt: in1h(),
    participants: [{ name: '최서연', profileImageUrl: '' }]
})
const conflict409 = () =>
    new AxiosError('conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: {} as never,
        data: { message: '마감되었거나 인원이 가득 찬 공고입니다.' }
    })

describe('(10) 공고 마지막 자리 경합(F32)', () => {
    it('응답 전에는 성공 대화상자가 없고, 진 쪽(409)에는 실패 안내만 나온다', () => {
        render(wrap(<AnnouncementCarousel announcements={[lastSeat()]} />))
        const button = screen.getByRole('button', { name: '참여하기' })
        fireEvent.click(button)
        fireEvent.click(button)
        expect(joinMocks.join).toHaveBeenCalledTimes(1)
        expect(screen.queryByText('참여했어요!')).toBeNull()
        act(() => joinMocks.onError?.(conflict409()))
        expect(screen.queryByText('참여했어요!')).toBeNull()
        expect(screen.queryByRole('dialog')).toBeNull()
        // 서버 합니다체 사유 대신 화면 문구(CE-01, #113)
        // 토스트 자리(role=status)는 빈자리 알림 버튼 것도 있어 여러 개다. 내용이 있는 것을 본다
        expect(
            screen
                .getAllByRole('status')
                .map(s => s.textContent)
                .join(' ')
        ).toContain('모집이 끝났거나 자리가 다 찼어요.')
    })

    it('2xx 응답 뒤에만 성공 대화상자를 띄운다. 마지막 자리면 모집 완료(B-09)', async () => {
        render(wrap(<AnnouncementCarousel announcements={[lastSeat()]} />))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        expect(screen.queryByRole('dialog')).toBeNull()
        act(() => joinMocks.onSuccess?.())
        // 서버 공고로 마감을 확인하는 동안은 입장 버튼을 막아 둔다
        expect(screen.getByRole('dialog').textContent).toContain(
            '대기실 확인 중…'
        )
        await act(async () => {})
        expect(screen.getByRole('dialog').textContent).toContain('모집 완료!')
    })

    it("'푸시 알림 켜기'로 닫은 뒤 다음 참여 성공에도 대화상자를 다시 띄운다(M1)", () => {
        const seatsLeft = { ...lastSeat(), targetCount: 3 }
        render(wrap(<AnnouncementCarousel announcements={[seatsLeft]} />))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        act(() => joinMocks.onSuccess?.())
        fireEvent.click(screen.getByRole('button', { name: '푸시 알림 켜기' }))
        expect(screen.queryByRole('dialog')).toBeNull()
        act(() => joinMocks.onSuccess?.())
        expect(screen.getByRole('dialog').textContent).toContain('참여했어요!')
    })

    it('실패하면 다시 누를 수 있다', () => {
        render(wrap(<AnnouncementCarousel announcements={[lastSeat()]} />))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        act(() => joinMocks.onError?.(new AxiosError('network')))
        fireEvent.click(screen.getByRole('button', { name: '참여하기' }))
        expect(joinMocks.join).toHaveBeenCalledTimes(2)
    })
})

describe('(11) 초대장 보내기 연타(F40)', () => {
    const page = () =>
        wrap(
            <SendInvitationPage />,
            '/send-invitation/2',
            '/send-invitation/:userId'
        )
    it('같은 순간 두 번 눌러도 요청은 1건', () => {
        render(page())
        const button = screen.getByRole('button', { name: '초대장 보내기' })
        fireEvent.click(button)
        fireEvent.click(button)
        expect(sendMocks.send).toHaveBeenCalledTimes(1)
    })
    it('다시 시도할 수 있는 실패면 잠금을 풀고, 409면 막는다', () => {
        render(page())
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        const first = sendMocks.send.mock.calls[0][1] as {
            onError: (e: unknown) => void
        }
        act(() => first.onError(new AxiosError('network')))
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        expect(sendMocks.send).toHaveBeenCalledTimes(2)
        const second = sendMocks.send.mock.calls[1][1] as {
            onError: (e: unknown) => void
        }
        act(() => second.onError(conflict409()))
        expect(
            (
                screen.getByRole('button', {
                    name: '초대장 보내기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
        expect(screen.getByRole('alert').textContent).toContain(
            '이미 이 친구에게 보낸 초대장이 있어요.'
        )
    })
    it('보내면 화면을 닫고 매칭 초대장 탭으로 돌아가 토스트로 알린다', () => {
        render(page())
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        act(() => sendMocks.onSuccess?.())
        expect(screen.getByText('다른 화면')).toBeTruthy()
        const notice = useNoticeStore.getState()
        expect(notice.message).toBe('초대장을 보냈어요.')
        expect(notice.action?.label).toBe('보기')
        act(() => notice.clear())
    })
    it('매칭 화면에서 왔으면 뒤로 가서 그 자리로 돌아간다', () => {
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter
                    initialEntries={[
                        '/matching?tab=invitation',
                        {
                            pathname: '/send-invitation/2',
                            state: { from: 'matching' }
                        }
                    ]}
                    initialIndex={1}>
                    <Routes>
                        <Route
                            path="/send-invitation/:userId"
                            element={<SendInvitationPage />}
                        />
                        <Route
                            path="/matching"
                            element={<div>매칭 화면</div>}
                        />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        act(() => sendMocks.onSuccess?.())
        expect(screen.getByText('매칭 화면')).toBeTruthy()
        act(() => useNoticeStore.getState().clear())
    })
    it('보내는 중에 다른 화면으로 떠났으면 그 화면을 두고 토스트만 띄운다', () => {
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter
                    initialEntries={[
                        '/matching?tab=invitation',
                        {
                            pathname: '/send-invitation/2',
                            state: { from: 'matching' }
                        }
                    ]}
                    initialIndex={1}>
                    <Link to="/home">홈으로</Link>
                    <Routes>
                        <Route
                            path="/send-invitation/:userId"
                            element={<SendInvitationPage />}
                        />
                        <Route
                            path="/matching"
                            element={<div>매칭 화면</div>}
                        />
                        <Route
                            path="/home"
                            element={<div>홈 화면</div>}
                        />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        fireEvent.click(screen.getByText('홈으로'))
        act(() => sendMocks.onSuccess?.())
        expect(screen.getByText('홈 화면')).toBeTruthy()
        expect(useNoticeStore.getState().message).toBe('초대장을 보냈어요.')
        act(() => useNoticeStore.getState().clear())
    })
    it('보내는 중에는 문구 수정과 디자인 바꾸기를 막는다', () => {
        sendMocks.isPending = true
        try {
            render(page())
            expect(
                (
                    screen.getByRole('button', {
                        name: '같이 밥 먹을래?'
                    }) as HTMLButtonElement
                ).disabled
            ).toBe(true)
            expect(
                screen
                    .getByRole('button', { name: '초대장 디자인 2' })
                    .getAttribute('aria-disabled')
            ).toBe('true')
        } finally {
            sendMocks.isPending = false
        }
    })
    const saveDraft = () =>
        sessionStorage.setItem(
            'invite.draft',
            JSON.stringify({
                text: '오늘 우동 어때? 같이 먹자!',
                at: Date.now()
            })
        )
    it('AI 메뉴 추천 → 초대장 탭에서 왔으면 그 메뉴로 문구가 채워지고, 보내면 지운다', () => {
        saveDraft()
        render(
            <QueryClientProvider client={new QueryClient()}>
                <MemoryRouter
                    initialEntries={[
                        '/matching?tab=invitation',
                        {
                            pathname: '/send-invitation/2',
                            state: { from: 'matching' }
                        }
                    ]}
                    initialIndex={1}>
                    <Routes>
                        <Route
                            path="/send-invitation/:userId"
                            element={<SendInvitationPage />}
                        />
                        <Route
                            path="/matching"
                            element={<div>매칭 화면</div>}
                        />
                    </Routes>
                </MemoryRouter>
            </QueryClientProvider>
        )
        expect(
            screen.getByRole('button', { name: '오늘 우동 어때? 같이 먹자!' })
        ).toBeTruthy()
        // 뒤로 가서 다른 친구를 골라도 쓰도록 열기만 해서는 지우지 않는다.
        expect(sessionStorage.getItem('invite.draft')).not.toBeNull()
        fireEvent.click(screen.getByRole('button', { name: '초대장 보내기' }))
        act(() => sendMocks.onSuccess?.())
        expect(sessionStorage.getItem('invite.draft')).toBeNull()
        act(() => useNoticeStore.getState().clear())
    })
    it('다른 길로 열면 남은 추천 문구를 쓰지 않는다', () => {
        saveDraft()
        render(page())
        expect(
            screen.getByRole('button', { name: '같이 밥 먹을래?' })
        ).toBeTruthy()
        sessionStorage.clear()
    })
    it('디자인 네 개가 모두 보이고 고른 것이 눌린 상태다', () => {
        render(page())
        expect(
            screen
                .getByRole('button', { name: '초대장 디자인 1' })
                .getAttribute('aria-pressed')
        ).toBe('true')
        fireEvent.click(screen.getByRole('button', { name: '초대장 디자인 3' }))
        expect(
            screen
                .getByRole('button', { name: '초대장 디자인 3' })
                .getAttribute('aria-pressed')
        ).toBe('true')
        expect(
            screen
                .getByRole('button', { name: '초대장 디자인 1' })
                .getAttribute('aria-pressed')
        ).toBe('false')
    })
    it('시연용 친구(음수 id)에게는 보낼 수 없다', () => {
        render(
            wrap(
                <SendInvitationPage />,
                '/send-invitation/-3',
                '/send-invitation/:userId'
            )
        )
        expect(
            (
                screen.getByRole('button', {
                    name: '초대장 보내기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
        expect(sendMocks.send).not.toHaveBeenCalled()
    })
})

describe('(12) 시연 계정 바꿔 들어오기(3차 리뷰 D1)', () => {
    afterEach(() => {
        vi.unstubAllGlobals()
        useAuthStore.getState().logout()
    })

    it('이전 사람의 userId·이름·프로필을 비우고 새 토큰만 남긴다', async () => {
        useAuthStore.setState({
            accessToken: 'old-token',
            userId: '101',
            username: '김민준',
            profile: {
                profileImageUrl: 'a.png',
                userName: '김민준',
                bio: '안녕',
                meetingCount: 3
            }
        })
        const replace = vi.fn()
        vi.stubGlobal('location', { ...window.location, replace })
        demoMocks.login.mockResolvedValue({
            data: { accessToken: 'new-token', signupRequired: false }
        })
        render(<DemoLoginSheet onClose={() => {}} />)
        fireEvent.change(screen.getByLabelText('시연 코드'), {
            target: { value: 'secret' }
        })
        fireEvent.click(screen.getByText('최서연'))
        fireEvent.click(screen.getByRole('button', { name: '시작하기' }))
        await vi.waitFor(() => expect(replace).toHaveBeenCalledWith('/'))
        expect(demoMocks.login).toHaveBeenCalledWith('secret', 2)
        expect(demoMocks.unregister).toHaveBeenCalledTimes(1)
        // 이전 사람의 세션이 살아 있을 때 해제해야 하므로 demoLogin 보다 먼저(r4-m2)
        expect(demoMocks.unregister.mock.invocationCallOrder[0]).toBeLessThan(
            demoMocks.login.mock.invocationCallOrder[0]
        )
        const state = useAuthStore.getState()
        expect(state.accessToken).toBe('new-token')
        expect(state.userId).toBeNull()
        expect(state.username).toBeNull()
        expect(state.profile.userName).toBeNull()
    })
})
