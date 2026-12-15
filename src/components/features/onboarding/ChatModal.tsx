import React, { useState, useRef, useEffect, useCallback } from 'react'
import { CommentIcon, DeleteIcon } from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { useSocket } from '@/contexts/SocketContext'
import { ChatInput } from '@/components/shared/ChatInput'
import { useAuthStore } from '@/store'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { displayName } from '@/lib/roomPeople'
import { useVisualViewportBox } from '@/hooks/useVisualViewportBox'
import type { ChatLine } from '@/lib/chatDelivery'
import { useChatDelivery } from './useChatDelivery'
type ChatMessageDto = ChatLine

interface ChatModalProps {
    isOpen: boolean
    onClose: () => void
    roomId?: string
}

export function ChatModal({ isOpen, onClose, roomId }: ChatModalProps) {
    const {
        socket,
        connected,
        chatMessages,
        roomId: socketRoomId,
        participants = []
    } = useSocket()
    const { userId } = useAuthStore()
    const { messages, send, retry } = useChatDelivery({
        socket,
        initial: chatMessages,
        roomId: roomId ?? socketRoomId ?? '',
        userId
    })
    const [newMessage, setNewMessage] = useState('')
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const sheetRef = useRef<HTMLDivElement>(null)
    // 열면 닫기 버튼으로 초점, Tab은 시트 안에서만, Esc로 닫고 채팅 열기 버튼으로 초점 복귀
    useDialogFocus(sheetRef, isOpen, onClose)
    const keyboardBox = useVisualViewportBox(isOpen)

    const inputRef = useCallback(
        (node: HTMLInputElement | null) => {
            if (node && isOpen) {
                // node.focus()
                scrollToBottom(false)
            }
        },
        [isOpen]
    )

    // 메시지 전송
    const handleSendMessage = () => {
        const text = newMessage.trim()
        if (!text) return
        send(text)
        setNewMessage('')
    }

    // Enter 키로 메시지 전송
    const handleKeyPress = (e: React.KeyboardEvent) => {
        // 한글 조합 중 Enter 는 마지막 글자를 확정하는 키다. 여기서 보내면 그 글자가 한 번 더 간다(AX-01)
        const native = e.nativeEvent as KeyboardEvent
        if (native.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            handleSendMessage()
        }
    }

    // 스크롤을 맨 아래로
    const scrollToBottom = (isSmooth: boolean = true) => {
        messagesEndRef.current?.scrollIntoView({
            behavior: isSmooth ? 'smooth' : 'auto'
        })
    }
    useEffect(() => {
        scrollToBottom()
    }, [messages])

    if (!isOpen) return null

    return (
        <div
            className="chat-overlay bg-opacity-40 fixed inset-0 z-1000 flex items-end justify-center bg-black/20"
            // 키보드가 올라오면 보이는 영역에 맞춘다. 입력칸이 키보드 뒤로 가거나 시트 머리가 잘리지 않게(AX-05)
            style={
                keyboardBox
                    ? {
                          top: keyboardBox.top,
                          height: keyboardBox.height,
                          bottom: 'auto'
                      }
                    : undefined
            }
            onClick={e => {
                if (e.target === e.currentTarget) onClose()
            }}>
            <div
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="chat-modal-title"
                tabIndex={-1}
                style={
                    keyboardBox
                        ? {
                              height: `min(80dvh, ${Math.max(keyboardBox.height - 24, 200)}px)`
                          }
                        : undefined
                }
                className="chat-sheet shadow-drop-1 rounded-t-16 w-app absolute bottom-0 flex h-[80dvh] flex-col">
                <ChatHeader onClose={onClose} />
                {/* 끊긴 동안에도 쓸 수 있다. 쓴 줄은 '보내는 중'으로 남았다가 다시 붙으면 간다(C-QA2) */}
                {socket && connected === false && (
                    <p
                        role="status"
                        className="text-caption-medium text-gray-7 bg-gray-2 px-20 py-8 break-keep">
                        연결이 끊겼어요. 다시 연결되면 쓴 메시지를 보낼게요.
                    </p>
                )}
                {/* 메시지 영역 */}
                <div
                    role="log"
                    aria-label="채팅 메시지"
                    className="bg-primary-200 flex flex-1 flex-col overflow-y-auto px-20 pt-30 pb-80">
                    {messages.map((message, index) => {
                        // 같은 사람이 이어 보낸 메시지는 간격을 좁히고 이름을 한 번만 보인다(카카오톡과 같은 방식)
                        const prev = messages[index - 1]
                        const continued =
                            prev !== undefined &&
                            String(prev.user.userId) ===
                                String(message.user.userId)
                        const gap =
                            index === 0 ? '' : continued ? 'mt-4' : 'mt-20'
                        return String(message.user.userId) ===
                            String(userId) ? (
                            <ChatMessageMy
                                key={`${message.messageId}-${index}`}
                                message={message}
                                onRetry={() => retry(message)}
                                className={gap}
                            />
                        ) : (
                            <ChatMessageOther
                                key={`${message.messageId}-${index}`}
                                message={message}
                                // 위쪽 친구 칩과 같은 닉네임(방 명단)으로 보인다
                                name={
                                    continued
                                        ? undefined
                                        : displayName(
                                              participants,
                                              message.user.userId,
                                              message.user.username
                                          )
                                }
                                className={gap}
                            />
                        )
                    })}
                    <div ref={messagesEndRef} />
                </div>

                {/* 입력 영역. 키보드가 올라와 있으면 홈 막대 여백이 필요 없어 키보드 바로 위에 붙인다 */}
                <div
                    className="absolute right-0 bottom-40 left-0 px-20"
                    style={keyboardBox ? { bottom: 12 } : undefined}>
                    <ChatInput
                        inputRef={
                            inputRef as unknown as React.RefObject<HTMLInputElement>
                        }
                        newMessage={newMessage}
                        setNewMessage={setNewMessage}
                        handleKeyPress={handleKeyPress}
                        handleSendMessage={handleSendMessage}
                        // 소켓 서버가 500자를 넘는 채팅을 거부한다
                        maxLength={500}
                    />
                </div>
            </div>
        </div>
    )
}

// 둘이면 '채팅', 셋 이상이면 '그룹 채팅 n명'. 1:1 초대 방도 '그룹 채팅'으로 보였다(C-QA6)
export const chatTitle = (people: number) =>
    people >= 3 ? `그룹 채팅 ${people}명` : '채팅'

const ChatHeader = ({ onClose }: { onClose: () => void }) => {
    const { participants = [] } = useSocket()
    const people = participants.length
    return (
        <div>
            {/* 헤더 */}
            <div className="rounded-t-16 flex items-center justify-center bg-white px-20 py-12">
                <div>
                    <h2
                        id="chat-modal-title"
                        className="text-body1-semibold text-black">
                        {chatTitle(people)}
                    </h2>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="absolute right-8 flex size-44 items-center justify-center"
                    aria-label="채팅창 닫기">
                    <DeleteIcon />
                </button>
            </div>
        </div>
    )
}
const ChatMessageMy = ({
    message,
    onRetry,
    className = ''
}: {
    message: ChatMessageDto
    onRetry: () => void
    className?: string
}) => {
    return (
        <div className={`flex flex-col items-end gap-4 ${className}`}>
            <div
                className={`shadow-drop-1 bg-primary-400 rounded-12 w-fit px-16 py-12 ${message.status === 'sending' ? 'opacity-70' : ''}`}>
                <span className="text-body2-medium break-words whitespace-pre-line text-black">
                    {message.text}
                </span>
            </div>
            {message.status === 'sending' && (
                <span className="text-caption-medium text-gray-6">
                    보내는 중
                </span>
            )}
            {message.status === 'failed' && (
                <div
                    role="alert"
                    className="flex flex-row items-center gap-4">
                    <span className="text-caption-medium text-primary-700">
                        보내지 못했어요.
                    </span>
                    <button
                        type="button"
                        onClick={onRetry}
                        className="text-caption-medium text-gray-7 min-h-44 px-4 underline">
                        다시 보내기
                    </button>
                </div>
            )}
        </div>
    )
}
const ChatMessageOther = ({
    message,
    name,
    className = ''
}: {
    message: ChatMessageDto
    // 없으면(이어 보낸 메시지) 이름 줄을 그리지 않는다
    name?: string
    className?: string
}) => {
    return (
        <div className={`flex flex-col justify-start gap-8 ${className}`}>
            {name && (
                <div className="text-caption-medium text-gray-5">{name}</div>
            )}
            <div
                className={`shadow-drop-1 rounded-12 w-fit bg-white px-16 py-12`}>
                <span className="text-body2-medium break-words whitespace-pre-line text-black">
                    {message.text}
                </span>
            </div>
        </div>
    )
}
// 채팅 버튼 컴포넌트. 닫혀 있는 동안 친구가 보낸 메시지 수를 배지로 보인다
interface ChatButtonProps {
    onClick: () => void
    className?: string
    isOpen: boolean
    unread?: number
}

export function ChatButton({
    onClick,
    className = '',
    isOpen,
    unread = 0
}: ChatButtonProps) {
    const count = isOpen ? 0 : unread
    return (
        <button
            type="button"
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            onClick={onClick}
            className={`shadow-drop-1 border-primary-400 relative flex items-center justify-center rounded-full border bg-white p-18 ${className}`}
            aria-label={
                count > 0 ? `채팅 열기, 안 읽은 메시지 ${count}개` : '채팅 열기'
            }>
            <CommentIcon strokecolor={COLORS.primaryMain} />
            {count > 0 && (
                <span
                    aria-hidden="true"
                    data-testid="chat-unread-badge"
                    className="text-11 bg-primary-700 absolute -top-2 -right-2 flex h-18 min-w-18 items-center justify-center rounded-full px-5 leading-none font-bold text-white tabular-nums">
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </button>
    )
}

// 새 채팅 미리보기 말풍선. 채팅 버튼 바로 위에 붙어 버튼에서 나온 말처럼 보인다.
// 폭은 글 길이만큼만, 최대 폭과 두 줄을 넘으면 …로 줄인다. 누르면 채팅을 연다.
// 화면 읽기 프로그램은 아래 숨은 상태 줄로 한 번 읽는다(말풍선은 채팅 버튼과 같은 일을 해서 숨긴다).
interface ChatPreviewBubbleProps {
    line: { name: string; text: string } | null
    open: boolean
    onClick: () => void
}

export function ChatPreviewBubble({
    line,
    open,
    onClick
}: ChatPreviewBubbleProps) {
    // 사라지는 동안에도 글이 남아 있도록 마지막 줄을 기억한다
    const lastRef = useRef(line)
    if (line) lastRef.current = line
    const shown = lastRef.current
    const visible = open && Boolean(line)
    return (
        <>
            <span
                role="status"
                aria-live="polite"
                className="sr-only">
                {visible && line ? `새 채팅, ${line.name}: ${line.text}` : ''}
            </span>
            {shown && (
                <button
                    type="button"
                    data-testid="chat-preview"
                    aria-hidden="true"
                    tabIndex={-1}
                    onClick={onClick}
                    className={`chat-preview rounded-16 shadow-drop-1 border-primary-200 rounded-br-4 absolute right-0 bottom-full mb-10 block min-h-44 w-max max-w-[min(264px,calc(var(--app-width)-40px))] border bg-white px-14 py-10 text-left ${
                        visible
                            ? 'translate-y-0 opacity-100'
                            : 'pointer-events-none translate-y-4 opacity-0'
                    }`}>
                    <span className="text-body2-medium text-gray-8 line-clamp-2 [overflow-wrap:anywhere]">
                        <span className="text-primary-700 font-semibold">
                            {shown.name}
                        </span>{' '}
                        {shown.text}
                    </span>
                </button>
            )}
        </>
    )
}
