import { useEffect, useRef, useState } from 'react'

export const COMMENT_MAX_LENGTH = 500

// 댓글 고치기 입력칸. 빈칸이거나 바뀐 게 없으면 저장을 막는다. Esc 로 취소.
export function CommentEditor({
    initial,
    authorName,
    onSave,
    onCancel
}: {
    initial: string
    authorName: string
    onSave: (content: string) => Promise<unknown>
    onCancel: () => void
}) {
    const [text, setText] = useState(initial)
    const [saving, setSaving] = useState(false)
    const ref = useRef<HTMLTextAreaElement | null>(null)
    useEffect(() => {
        const el = ref.current
        if (!el) return
        el.focus()
        el.setSelectionRange(el.value.length, el.value.length)
    }, [])
    const trimmed = text.trim()
    const canSave = !saving && trimmed.length > 0 && trimmed !== initial.trim()
    const save = async () => {
        if (!canSave) return
        setSaving(true)
        try {
            await onSave(trimmed)
        } catch {
            // 실패 안내는 부모가 띄운다. 쓰던 글은 그대로 둔다.
        } finally {
            setSaving(false)
        }
    }
    return (
        <div className="flex w-full flex-col gap-8">
            <textarea
                ref={ref}
                value={text}
                maxLength={COMMENT_MAX_LENGTH}
                rows={2}
                aria-label={`${authorName}님 댓글 고치기`}
                onChange={e => setText(e.target.value)}
                onKeyDown={e => {
                    if (e.key === 'Escape') {
                        e.preventDefault()
                        onCancel()
                    }
                }}
                className="text-body1-medium text-gray-7 rounded-8 border-gray-4 focus:border-primary-500 w-full resize-none border bg-white px-12 py-8 outline-none"
            />
            <div className="flex flex-row items-center justify-between">
                <span
                    aria-hidden="true"
                    className="text-caption-regular text-gray-5">
                    {text.length}/{COMMENT_MAX_LENGTH}
                </span>
                <div className="flex flex-row gap-8">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="text-body2-medium text-gray-6 flex min-h-44 items-center px-8">
                        취소
                    </button>
                    <button
                        type="button"
                        onClick={save}
                        disabled={!canSave}
                        className="text-body2-semibold text-primary-700 disabled:text-gray-4 flex min-h-44 items-center px-8">
                        {saving ? '저장 중…' : '저장'}
                    </button>
                </div>
            </div>
        </div>
    )
}

// 답글이 있어 자리만 남은 지운 댓글. 누가 썼는지와 내용은 보이지 않는다.
export function DeletedComment({ reply = false }: { reply?: boolean }) {
    return (
        <p
            className={`text-body1-medium text-gray-5 ${
                reply ? 'rounded-12 bg-white py-12 pl-16' : 'py-4'
            }`}>
            삭제된 댓글이에요.
        </p>
    )
}
