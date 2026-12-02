import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 투표 카드 프로필 사진(C-RM1), 채팅 이름·안 읽은 배지
type Handler = (...args: unknown[]) => void
const handlers = new Map<string, Handler[]>()
const fire = (event: string, ...args: unknown[]) => {
    for (const h of handlers.get(event) ?? []) h(...args)
}
const socketObj = {
    on: (e: string, h: Handler) => {
        handlers.set(e, [...(handlers.get(e) ?? []), h])
    },
    off: (e: string, h: Handler) => {
        handlers.set(
            e,
            (handlers.get(e) ?? []).filter(x => x !== h)
        )
    },
    emit: () => {}
}
const participants = [
    {
        userId: '1',
        username: '떵이',
        userProfileImageURL: 'https://img/1.jpg',
        ready: false
    },
    { userId: '2', username: '똥휘', userProfileImageURL: '', ready: false },
    { userId: '3', username: '나', userProfileImageURL: '', ready: false },
    { userId: '4', username: '넷째', userProfileImageURL: '', ready: false }
]
vi.mock('@/assets/icons', async () => {
    const actual =
        await vi.importActual<Record<string, unknown>>('@/assets/icons')
    return Object.fromEntries(Object.keys(actual).map(key => [key, () => null]))
})
vi.mock('@/contexts/SocketContext', () => ({
    useSocket: () => ({
        socket: socketObj,
        chatMessages: [],
        roomId: 'r1',
        participants
    }),
    useRoomParticipants: () => participants
}))

import { FriendProfileList } from './FriendProfileList'
import { ChatButton, ChatModal, ChatPreviewBubble } from './ChatModal'
import { useChatUnread } from '@/hooks/useChatUnread'
import { useAuthStore } from '@/store'

beforeEach(() => {
    handlers.clear()
    Element.prototype.scrollIntoView = vi.fn()
    useAuthStore.setState({ userId: '3' } as never)
})
afterEach(() => cleanup())

const line = (id: string, userId: string, username: string, text: string) => ({
    messageId: id,
    roomId: 'r1',
    user: { userId, username },
    text,
    createdAt: '2026-12-01T00:00:00Z'
})

describe('고른 친구 프로필', () => {
    it('명단의 사진을 보이고, 사진이 없으면 이름 첫 글자를 보인다', () => {
        const { container } = render(
            <FriendProfileList selectedUsers={['1', '2']} />
        )
        expect(container.querySelector('img')?.getAttribute('src')).toBe(
            'https://img/1.jpg'
        )
        expect(container.textContent).toContain('똥')
        expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
            '떵이, 똥휘 골랐어요'
        )
    })
    it('세 명을 넘으면 +n 으로 묶는다', () => {
        const { container } = render(
            <FriendProfileList selectedUsers={['1', '2', '3', '4']} />
        )
        expect(container.textContent).toContain('+1')
    })
})

describe('채팅 이름', () => {
    it('토큰의 옛 이름 대신 명단 닉네임을 보이고, 이어 보낸 메시지는 이름을 한 번만', () => {
        render(
            <ChatModal
                isOpen
                onClose={() => {}}
            />
        )
        act(() => {
            fire('chat-message', line('m1', '1', '정수현', '하이'))
            fire('chat-message', line('m2', '1', '정수현', '똥휘'))
        })
        expect(screen.queryByText('정수현')).toBeNull()
        expect(screen.getAllByText('떵이')).toHaveLength(1)
    })
})

function Harness({ isOpen }: { isOpen: boolean }) {
    const { unread, preview } = useChatUnread({
        socket: socketObj as never,
        isOpen,
        myId: '3',
        people: participants
    })
    return (
        <>
            <ChatButton
                onClick={() => {}}
                isOpen={isOpen}
                unread={unread}
            />
            <p data-testid="preview">{preview ?? ''}</p>
        </>
    )
}

describe('안 읽은 채팅', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())
    it('닫혀 있을 때 친구 메시지만 세고 미리보기를 잠깐 보인다', () => {
        const { rerender } = render(<Harness isOpen={false} />)
        act(() => {
            fire('chat-message', line('m1', '1', '정수현', '하이'))
            fire('chat-message', line('m2', '3', '나', '내 메시지'))
        })
        expect(screen.getByTestId('chat-unread-badge').textContent).toBe('1')
        expect(screen.getByRole('button').getAttribute('aria-label')).toBe(
            '채팅 열기, 안 읽은 메시지 1개'
        )
        expect(screen.getByTestId('preview').textContent).toBe('떵이: 하이')
        act(() => {
            vi.advanceTimersByTime(4500)
        })
        expect(screen.getByTestId('preview').textContent).toBe('')
        // 10초 안에 또 오면 배지만 오르고, 간격이 지나면 마지막 것만 보인다
        act(() => {
            fire('chat-message', line('m3', '2', '똥휘', '첫째'))
            fire('chat-message', line('m4', '2', '똥휘', '둘째'))
        })
        expect(screen.getByTestId('chat-unread-badge').textContent).toBe('3')
        expect(screen.getByTestId('preview').textContent).toBe('')
        act(() => {
            vi.advanceTimersByTime(5500)
        })
        expect(screen.getByTestId('preview').textContent).toBe('똥휘: 둘째')
        rerender(<Harness isOpen />)
        expect(screen.queryByTestId('chat-unread-badge')).toBeNull()
        rerender(<Harness isOpen={false} />)
        expect(screen.queryByTestId('chat-unread-badge')).toBeNull()
    })
    it('미리보기 말풍선은 이름과 내용을 보이고, 누르면 채팅을 연다', () => {
        const onClick = vi.fn()
        const { rerender } = render(
            <ChatPreviewBubble
                line={{ name: '떵이', text: '하이' }}
                open
                onClick={onClick}
            />
        )
        const bubble = screen.getByTestId('chat-preview')
        expect(bubble.textContent).toBe('떵이 하이')
        // 화면 읽기 프로그램은 상태 줄로 한 번만 읽는다
        expect(screen.getByRole('status').textContent).toBe(
            '새 채팅, 떵이: 하이'
        )
        expect(bubble.getAttribute('aria-hidden')).toBe('true')
        expect(bubble.firstElementChild?.className).toContain('line-clamp-2')
        bubble.click()
        expect(onClick).toHaveBeenCalledTimes(1)
        // 사라지는 동안 글은 남고 누를 수 없다
        rerender(
            <ChatPreviewBubble
                line={null}
                open
                onClick={onClick}
            />
        )
        expect(screen.getByTestId('chat-preview').textContent).toBe('떵이 하이')
        expect(screen.getByTestId('chat-preview').className).toContain(
            'pointer-events-none'
        )
        expect(screen.getByRole('status').textContent).toBe('')
    })
    it('여러 줄 메시지는 미리보기에서 한 줄로 줄인다', () => {
        render(<Harness isOpen={false} />)
        act(() => {
            fire('chat-message', line('m1', '1', '정수현', '첫 줄\n\n둘째 줄'))
        })
        expect(screen.getByTestId('preview').textContent).toBe(
            '떵이: 첫 줄 둘째 줄'
        )
    })
    it('99개를 넘으면 99+', () => {
        render(
            <ChatButton
                onClick={() => {}}
                isOpen={false}
                unread={120}
            />
        )
        expect(screen.getByTestId('chat-unread-badge').textContent).toBe('99+')
    })
})
