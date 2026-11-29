import { DeleteCircleIcon, SendIcon } from '@/assets/icons'
import React, { forwardRef } from 'react'

export const ChatInput = forwardRef<
    HTMLInputElement,
    {
        inputRef?: React.RefObject<HTMLInputElement>
        newMessage: string
        setNewMessage: (value: string) => void
        handleKeyPress: (e: React.KeyboardEvent) => void
        handleSendMessage: () => void
        maxLength?: number
    }
>(
    (
        {
            inputRef,
            newMessage,
            setNewMessage,
            handleKeyPress,
            handleSendMessage,
            maxLength
        },
        ref
    ) => {
        return (
            <div className="shadow-drop-1 flex w-full items-center justify-between rounded-full bg-white px-16 py-8">
                <input
                    ref={inputRef}
                    type="text"
                    placeholder="메시지를 입력해 주세요."
                    aria-label="메시지 입력"
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 min-w-0 flex-1 bg-transparent focus:outline-none"
                    value={newMessage}
                    maxLength={maxLength}
                    onChange={e => setNewMessage(e.target.value)}
                    onKeyDown={handleKeyPress}
                />
                {/* 스크롤된 상태로 채팅창 표시 */}
                <div className="flex shrink-0 items-center gap-10">
                    {newMessage && (
                        <button
                            onClick={() => setNewMessage('')}
                            type="button"
                            aria-label="입력 지우기"
                            className="-my-14 flex h-44 w-24 items-center justify-center">
                            <DeleteCircleIcon />
                        </button>
                    )}
                    <button
                        type="button"
                        aria-label="메시지 보내기"
                        className="-my-12 flex h-44 w-24 items-center justify-center"
                        onClick={() => handleSendMessage()}>
                        <SendIcon />
                    </button>
                </div>
            </div>
        )
    }
)
