import { DeleteCircleIcon, SendIcon } from '@/assets/icons'
import React, { useId } from 'react'
import { COMMENT_MAX_LENGTH } from './CommentEditor'

// 남은 글자 안내를 보이기 시작하는 지점(한도의 80%)
const COUNTER_FROM = Math.floor(COMMENT_MAX_LENGTH * 0.8)

// 댓글 입력칸. 채팅 입력(ChatInput)과 모양은 같고 댓글에만 필요한 것을 더했다.
// - 답글 대상 표시와 취소(AX-02)
// - 보내는 중 표시와 잠금(FL-07): 보내는 동안 글은 칸에 남겨 두고(readOnly) 끝나면 비운다
// - 글자 수 한도와 남은 글자(AX-07)
export function CommentInput({
    inputRef,
    value,
    onChange,
    onSubmit,
    sending,
    replyTo,
    onCancelReply
}: {
    inputRef?: React.Ref<HTMLInputElement>
    value: string
    onChange: (value: string) => void
    onSubmit: () => void
    sending: boolean
    /** 답글 대상의 이름. 없으면 새 댓글 */
    replyTo: string | null
    onCancelReply: () => void
}) {
    const id = useId()
    const replyId = `${id}-reply`
    const countId = `${id}-count`
    const length = value.length
    const remaining = COMMENT_MAX_LENGTH - length
    const showCount = length >= COUNTER_FROM
    const full = remaining <= 0
    // 공백만 있으면 보낼 것이 없다. 버튼을 흐리게 두어 눌러도 안 간다는 것을 미리 보인다(C-QA5)
    const blank = value.trim().length === 0

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // 한글 조합 중 Enter는 글자 확정용이라 보내지 않는다(마지막 글자가 한 번 더 가는 문제)
        if (e.nativeEvent.isComposing || e.keyCode === 229) return
        if (e.key === 'Enter') {
            e.preventDefault()
            if (!blank) onSubmit()
        } else if (e.key === 'Escape' && replyTo) {
            e.preventDefault()
            onCancelReply()
        }
    }

    const describedBy =
        [replyTo ? replyId : null, showCount ? countId : null]
            .filter(Boolean)
            .join(' ') || undefined

    return (
        <div className="flex w-full flex-col gap-4">
            {replyTo && (
                <div className="flex flex-row items-center justify-between px-16">
                    <span
                        id={replyId}
                        className="text-caption-medium text-gray-6 min-w-0 truncate">
                        {replyTo}님에게 답글 다는 중
                    </span>
                    <button
                        type="button"
                        onClick={onCancelReply}
                        // 누를 때 입력칸 초점이 빠지지 않게(키보드가 내려가지 않게)
                        onPointerDown={e => e.preventDefault()}
                        className="text-caption-medium text-gray-6 -my-14 flex min-h-44 shrink-0 items-center px-8 underline underline-offset-2">
                        답글 취소
                    </button>
                </div>
            )}
            <div
                aria-busy={sending || undefined}
                className="shadow-drop-1 flex w-full items-center justify-between rounded-full bg-white px-16 py-8">
                <input
                    ref={inputRef}
                    type="text"
                    enterKeyHint="send"
                    autoComplete="off"
                    placeholder={
                        replyTo
                            ? '답글을 입력해 주세요.'
                            : '댓글을 입력해 주세요.'
                    }
                    aria-label={replyTo ? '답글 입력' : '댓글 입력'}
                    aria-describedby={describedBy}
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 read-only:text-gray-5 -my-10 min-w-0 flex-1 bg-transparent py-10 focus:outline-none"
                    value={value}
                    // 서버 한도와 같은 기준(UTF-16 길이, Java String.length)으로 막는다
                    maxLength={COMMENT_MAX_LENGTH}
                    // disabled 는 초점을 빼서 모바일 키보드가 내려간다. 보내는 동안은 readOnly 로 잠근다
                    readOnly={sending}
                    onChange={e => onChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <div className="flex shrink-0 items-center gap-10">
                    {value && !sending && (
                        <button
                            onClick={() => {
                                onChange('')
                                // 지우기는 답글 대상도 함께 푼다(AX-02)
                                if (replyTo) onCancelReply()
                            }}
                            onPointerDown={e => e.preventDefault()}
                            type="button"
                            aria-label="입력 지우기"
                            className="relative -my-14 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-5 before:left-0 before:content-['']">
                            <DeleteCircleIcon />
                        </button>
                    )}
                    <button
                        type="button"
                        aria-label={sending ? '댓글 보내는 중' : '댓글 보내기'}
                        aria-disabled={sending || blank || undefined}
                        className={`relative -my-12 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-16 before:-left-5 before:content-[''] ${blank && !sending ? 'opacity-40' : ''}`}
                        onPointerDown={e => e.preventDefault()}
                        onClick={() => {
                            if (!sending && !blank) onSubmit()
                        }}>
                        {sending ? (
                            <span
                                aria-hidden="true"
                                className="border-gray-2 border-t-primary-main block h-20 w-20 rounded-full border-2 motion-safe:animate-spin"
                            />
                        ) : (
                            <SendIcon />
                        )}
                    </button>
                </div>
            </div>
            {showCount && (
                <p
                    id={countId}
                    className={`text-caption-regular px-16 text-right ${
                        full ? 'text-primary-700' : 'text-gray-5'
                    }`}>
                    {full
                        ? `${COMMENT_MAX_LENGTH}자까지 쓸 수 있어요`
                        : `${remaining}자 남았어요`}
                </p>
            )}
            {/* 화면낭독기에는 글자마다 읽지 않고 상태가 바뀔 때만 알린다 */}
            <p
                className="sr-only"
                aria-live="polite">
                {sending
                    ? '댓글을 보내는 중이에요.'
                    : full
                      ? `${COMMENT_MAX_LENGTH}자를 다 썼어요.`
                      : showCount
                        ? `${COMMENT_MAX_LENGTH}자까지 쓸 수 있어요.`
                        : ''}
            </p>
        </div>
    )
}
