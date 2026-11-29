import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
    CommentIcon,
    DeleteIcon,
    DeleteCircleIcon,
    SendIcon
} from '@/assets/icons'
import { COLORS } from '@/constants/colors'
import { useSocket } from '@/contexts/SocketContext'
import { ChatInput } from '@/components/shared'
import { useAuthStore } from '@/store'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import { isChatPayload } from '@/lib/roomNotice'
interface ChatMessageDto {
    messageId: string
    roomId: string
    user: {
        userId: string | null
        username: string
    }
    text?: string
    imageUrl?: string
    createdAt: string
}

interface ChatModalProps {
    isOpen: boolean
    onClose: () => void
    roomId?: string
}

export function ChatModal({ isOpen, onClose, roomId }: ChatModalProps) {
    const { socket, chatMessages, roomId: socketRoomId } = useSocket()
    const { userId } = useAuthStore()
    const [messages, setMessages] = useState<ChatMessageDto[]>(
        chatMessages || []
    )
    const [newMessage, setNewMessage] = useState('')
    const messagesEndRef = useRef<HTMLDivElement>(null)
    const sheetRef = useRef<HTMLDivElement>(null)
    // 열면 닫기 버튼으로 초점, Tab은 시트 안에서만, Esc로 닫고 채팅 열기 버튼으로 초점 복귀
    useDialogFocus(sheetRef, isOpen, onClose)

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
        if (newMessage.trim()) {
            const message: ChatMessageDto = {
                messageId: Date.now().toString(),
                roomId: roomId ?? socketRoomId ?? '',
                user: {
                    userId: userId,
                    username: '나'
                },
                text: newMessage.trim(),
                createdAt: new Date().toISOString()
            }
            setMessages(prev => [...prev, message])
            setNewMessage('')
            socket?.emit('chat-message', message)
        }
    }

    // Enter 키로 메시지 전송
    const handleKeyPress = (e: React.KeyboardEvent) => {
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
        if (!socket) return
        // 오류 본문({ok:false})이나 user 가 없는 값은 채팅 줄로 넣지 않는다. 넣으면 그릴 때 화면이 깨진다(CE-07)
        const handleChatMessage = (message: unknown) => {
            if (!isChatPayload(message)) return
            setMessages(prev => [...prev, message as ChatMessageDto])
        }
        const handleChatMessages = (messages: unknown) => {
            if (!Array.isArray(messages)) return
            setMessages(messages.filter(isChatPayload) as ChatMessageDto[])
        }
        socket.on('chat-message', handleChatMessage)
        socket.on('chat-messages', handleChatMessages)
        return () => {
            socket.off('chat-message', handleChatMessage)
            socket.off('chat-messages', handleChatMessages)
        }
    }, [socket])
    useEffect(() => {
        scrollToBottom()
    }, [messages])

    if (!isOpen) return null

    return (
        <div
            className="chat-overlay bg-opacity-40 fixed inset-0 z-1000 flex items-end justify-center bg-black/20"
            onClick={e => {
                if (e.target === e.currentTarget) onClose()
            }}>
            <div
                ref={sheetRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby="chat-modal-title"
                tabIndex={-1}
                className="chat-sheet shadow-drop-1 rounded-t-16 w-app absolute bottom-0 flex h-[80dvh] flex-col">
                <ChatHeader onClose={onClose} />
                {/* 메시지 영역 */}
                <div
                    role="log"
                    aria-label="채팅 메시지"
                    className="bg-primary-200 flex flex-1 flex-col gap-20 overflow-y-auto px-20 pt-30 pb-80">
                    {messages.map((message, index) =>
                        message.user.userId === userId ? (
                            <ChatMessageMy
                                key={`${message.messageId}-${index}`}
                                message={message}
                            />
                        ) : (
                            <ChatMessageOther
                                key={`${message.messageId}-${index}`}
                                message={message}
                            />
                        )
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* 입력 영역 */}
                <div className="absolute right-0 bottom-40 left-0 px-20">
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

const ChatHeader = ({ onClose }: { onClose: () => void }) => {
    return (
        <div>
            {/* 헤더 */}
            <div className="rounded-t-16 flex items-center justify-center bg-white px-20 py-12">
                <div>
                    <h2
                        id="chat-modal-title"
                        className="text-body1-semibold text-black">
                        그룹 채팅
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
const ChatMessageMy = ({ message }: { message: ChatMessageDto }) => {
    return (
        <div className={`flex justify-end`}>
            <div
                className={`shadow-drop-1 bg-primary-400 rounded-12 w-fit px-16 py-12`}>
                <span className="text-body2-medium break-words whitespace-pre-line text-black">
                    {message.text}
                </span>
            </div>
        </div>
    )
}
const ChatMessageOther = ({ message }: { message: ChatMessageDto }) => {
    return (
        <div className={`flex flex-col justify-start gap-12`}>
            <div className="text-caption-medium text-gray-5 mb-1">
                {message.user.username}
            </div>
            <div
                className={`shadow-drop-1 rounded-12 w-fit bg-white px-16 py-12`}>
                <span className="text-body2-medium break-words whitespace-pre-line text-black">
                    {message.text}
                </span>
            </div>
        </div>
    )
}
// 채팅 버튼 컴포넌트
interface ChatButtonProps {
    onClick: () => void
    className?: string
    isOpen: boolean
}

export function ChatButton({
    onClick,
    className = '',
    isOpen
}: ChatButtonProps) {
    // const { socket, userId } = useSocket()
    // const [unreadCount, setUnreadCount] = useState(0)
    // useEffect(() => {
    //     const handleChatMessage = (message: ChatMessageDto) => {
    //         console.log(message.user.userId !== userId, isOpen)
    //         if (message.user.userId !== userId && !isOpen) {
    //             setUnreadCount(prev => prev + 1)
    //         }
    //     }
    //     socket?.on('chat-message', handleChatMessage)
    //     return () => {
    //         socket?.off('chat-message', handleChatMessage)
    //     }
    // }, [])
    // useEffect(() => {
    //     console.log('isOpen', isOpen)
    //     if (isOpen) {
    //         setUnreadCount(0)
    //     }
    // }, [isOpen])
    return (
        <>
            {/* {unreadCount > 0 && !isOpen && (
                <div className="text-caption-medium absolute -top-1 -right-1 flex h-12 w-12 items-center justify-center rounded-full bg-red-500 text-white">
                    {unreadCount}
                </div>
            )} */}
            <button
                type="button"
                aria-haspopup="dialog"
                aria-expanded={isOpen}
                onClick={onClick}
                className={`shadow-drop-1 border-primary-400 flex items-center justify-center rounded-full border bg-white p-18 ${className}`}
                aria-label="채팅 열기">
                <CommentIcon strokecolor={COLORS.primaryMain} />
            </button>
        </>
    )
}
