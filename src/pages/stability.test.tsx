// 안정성 회귀 시험: 소켓 리스너 재등록·해제(6), 전역 오류 경계(7), 초대장 중복 클릭(8), 댓글 실패 안내(9)
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'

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
    useSocket: () => ({ ...socketState, matchType: 'announcement' })
}))
vi.mock('@/hooks', () => ({
    useKakaoMap: () => ({
        isLoaded: false,
        kakao: null,
        createPlaces: () => null
    }),
    useHeader: () => ({ setTitle: () => {}, resetHeader: () => {} }),
    useBottomNav: () => ({ hideBottomNav: () => {}, resetBottomNav: () => {} })
}))
vi.mock('@/assets/graphics', () => ({
    CardPlateGraphic: () => <svg />,
    CardBobGraphic: () => <svg />
}))
vi.mock('@/lib', () => ({ buildCommentTree: (c: unknown[]) => c }))
vi.mock('@/components', () => ({
    KakaoMap: () => <div />,
    SearchInput: () => <div />,
    LocationCadidateItem: ({
        location
    }: {
        location: { placeName: string }
    }) => <div>{location.placeName}</div>,
    RestaurantCard: ({
        restaurant
    }: {
        restaurant: { place_name: string; selectUsers: string[] }
    }) => (
        <div>
            {restaurant.place_name}:{restaurant.selectUsers.join(',')}
        </div>
    ),
    InvitationCard: ({ editText }: { editText: string }) => (
        <div>{editText}</div>
    ),
    PostCard: () => <div />,
    CommentList: () => <div />,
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

const invitationMocks = {
    accept: vi.fn(),
    reject: vi.fn(),
    acceptPending: false,
    list: [{ invitationId: 7, inviterName: '친구2', message: '같이 밥 먹자' }]
}
vi.mock('@/query/invitationQuery', () => ({
    useGetInvitations: () => ({
        data: { data: invitationMocks.list },
        isLoading: false
    }),
    useAcceptInvitation: () => ({
        mutate: invitationMocks.accept,
        isPending: invitationMocks.acceptPending
    }),
    useRejectInvitation: () => ({
        mutate: invitationMocks.reject,
        isPending: false
    })
}))

const commentMocks: {
    send: ReturnType<typeof vi.fn>
    hookOnError: (() => void) | null
} = { send: vi.fn(), hookOnError: null }
const NO_COMMENTS: unknown[] = []
const refetchComments = vi.fn()
vi.mock('@/query', () => ({
    useCommentArticle: (_s: () => void, onError: () => void) => {
        commentMocks.hookOnError = onError
        return { mutate: commentMocks.send, isPending: false }
    },
    useDeleteArticleComment: () => ({ mutate: vi.fn(), isPending: false }),
    useGetArticleComments: () => ({
        data: NO_COMMENTS,
        refetch: refetchComments
    }),
    useGetArticle: () => ({ data: undefined })
}))

import { LocationSelectionPage } from './match-onboarding/LocationSelectionPage'
import { RestaurantPage } from './match-onboarding/RestaurantPage'
import { ReadInvitationPage } from './match/ReadInvitationPage'
import { CommentPage } from './home/CommentPage'
import { ErrorBoundary } from '@/components/shared/ErrorBoundary'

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
                { id: 'c1', placeName: '검증로 앞', lat: 37, lng: 127 }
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
        expect(
            (
                screen.getByRole('button', {
                    name: '수락하기'
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
    })
})

describe('(9) 댓글 전송 실패', () => {
    const page = () => wrap(<CommentPage />, '/post/5', '/post/:postId')

    it('실패하면 토스트를 띄우고 쓰던 글을 되돌린다', () => {
        render(page())
        const input = screen.getByLabelText('댓글') as HTMLInputElement
        fireEvent.change(input, { target: { value: '맛있어 보여요' } })
        fireEvent.click(screen.getByRole('button', { name: '보내기' }))
        expect(commentMocks.send).toHaveBeenCalledTimes(1)
        expect(input.value).toBe('')
        const opts = commentMocks.send.mock.calls[0][1] as {
            onError: () => void
        }
        act(() => {
            commentMocks.hookOnError!()
            opts.onError()
        })
        expect(screen.getByRole('status').textContent).toContain(
            '댓글을 남기지 못했어요'
        )
        expect(input.value).toBe('맛있어 보여요')
    })

    it('빈 글과 한글 조합 중 Enter는 보내지 않는다', () => {
        render(page())
        const input = screen.getByLabelText('댓글')
        fireEvent.click(screen.getByRole('button', { name: '보내기' }))
        fireEvent.change(input, { target: { value: '   ' } })
        fireEvent.keyDown(input, { key: 'Enter' })
        fireEvent.change(input, { target: { value: '맛있' } })
        fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
        expect(commentMocks.send).not.toHaveBeenCalled()
        fireEvent.keyDown(input, { key: 'Enter' })
        expect(commentMocks.send).toHaveBeenCalledTimes(1)
    })
})
