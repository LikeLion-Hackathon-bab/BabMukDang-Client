import { DeleteCircleIcon, SendIcon } from '@/assets/icons'
import React, { forwardRef, useId, useState } from 'react'
import { pasteOverflows, shouldShowCount } from '@/lib/charLimit'

// 버튼을 눌러도 입력칸 초점이 빠지지 않게 한다. 모바일에서 보낼 때마다 키보드가 내려갔다(AX-04).
// 카카오톡 웹·슬랙 웹과 같은 방식. 클릭(보내기·지우기)은 그대로 일어난다
const keepInputFocus = (e: React.PointerEvent | React.MouseEvent) =>
    e.preventDefault()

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
        const countId = useId()
        // 붙여넣은 글이 한도를 넘어 잘렸는지. 아래로 줄이면 안내를 지운다(AX-07)
        const [clipped, setClipped] = useState(false)
        const showCount = shouldShowCount(newMessage.length, maxLength)
        const atLimit =
            typeof maxLength === 'number' && newMessage.length >= maxLength
        return (
            <div className="relative w-full">
                {atLimit && (
                    <p
                        role="status"
                        className="text-caption-medium text-gray-7 shadow-drop-1 absolute right-8 bottom-full mb-8 rounded-full bg-white px-12 py-6">
                        {maxLength}자까지 보낼 수 있어요.
                        {clipped && ' 넘는 부분은 빠졌어요.'}
                    </p>
                )}
                <div className="shadow-drop-1 flex w-full items-center justify-between rounded-full bg-white px-16 py-8">
                    <input
                        ref={inputRef}
                        type="text"
                        placeholder="메시지를 입력해 주세요."
                        aria-label="메시지 입력"
                        aria-describedby={showCount ? countId : undefined}
                        className="text-body1-medium text-gray-7 placeholder:text-gray-3 -my-10 min-w-0 flex-1 bg-transparent py-10 focus:outline-none"
                        value={newMessage}
                        maxLength={maxLength}
                        onChange={e => {
                            setNewMessage(e.target.value)
                            if (
                                clipped &&
                                maxLength &&
                                e.target.value.length < maxLength
                            )
                                setClipped(false)
                        }}
                        onPaste={e => {
                            const t = e.currentTarget
                            setClipped(
                                pasteOverflows(
                                    t.value,
                                    e.clipboardData.getData('text'),
                                    t.selectionStart,
                                    t.selectionEnd,
                                    maxLength
                                )
                            )
                        }}
                        onKeyDown={e => {
                            // 한글 조합 중 Enter 는 글자 확정이다. 보내지 않는다(AX-01).
                            // 사파리는 확정 Enter 에 isComposing=false·keyCode 229 를 주므로 둘 다 본다
                            if (
                                e.key === 'Enter' &&
                                (e.nativeEvent.isComposing || e.keyCode === 229)
                            )
                                return
                            handleKeyPress(e)
                        }}
                    />
                    <div className="flex shrink-0 items-center gap-10">
                        {showCount && (
                            <span
                                id={countId}
                                className={`text-caption-medium tabular-nums ${atLimit ? 'text-primary-700' : 'text-gray-5'}`}>
                                <span className="sr-only">글자 수 </span>
                                {newMessage.length}/{maxLength}
                            </span>
                        )}
                        {newMessage && (
                            <button
                                onClick={() => {
                                    setNewMessage('')
                                    setClipped(false)
                                }}
                                onPointerDown={keepInputFocus}
                                onMouseDown={keepInputFocus}
                                type="button"
                                aria-label="입력 지우기"
                                className="relative -my-14 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-5 before:-left-15 before:content-['']">
                                <DeleteCircleIcon />
                            </button>
                        )}
                        <button
                            type="button"
                            aria-label="메시지 보내기"
                            className="relative -my-12 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-16 before:-left-5 before:content-['']"
                            onPointerDown={keepInputFocus}
                            onMouseDown={keepInputFocus}
                            onClick={() => {
                                setClipped(false)
                                handleSendMessage()
                            }}>
                            <SendIcon />
                        </button>
                    </div>
                </div>
            </div>
        )
    }
)
