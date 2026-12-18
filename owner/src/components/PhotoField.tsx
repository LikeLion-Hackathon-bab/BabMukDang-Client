import { useEffect, useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/shared/buttonStyle'
import {
    photoErrorMessage,
    uploadPhoto,
    type UploadedPhoto
} from '@owner/lib/photo'

// 사진 한 장 고르기: 고르면 바로 올리고 주소를 넘긴다
export function PhotoField({
    label,
    hint,
    value,
    onChange,
    onBusyChange,
    maxEdge,
    required = false,
    error: formError,
    upload = uploadPhoto
}: {
    label: string
    hint?: string
    value: string | null
    onChange: (url: string | null) => void
    onBusyChange?: (busy: boolean) => void
    maxEdge?: number
    required?: boolean
    /** 화면이 알려 줄 오류(예: 제출할 때 사진이 없음). 올리기 오류가 먼저 보인다 */
    error?: string
    /** 주소(공개 사진)나 값·미리보기(비공개 서류 키)를 돌려준다 */
    upload?: (file: File, maxEdge?: number) => Promise<string | UploadedPhoto>
}) {
    const id = useId()
    const labelId = `${id}-label`
    const actionId = `${id}-action`
    const hintId = `${id}-hint`
    const errorId = `${id}-error`
    const removeId = `${id}-remove`
    const input = useRef<HTMLInputElement>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    // 비공개 서류는 값(키)으로 그릴 수 없어 기기 안 사진 주소(blob:)를 따로 둔다. 바뀌거나 닫히면 놓아준다
    const [preview, setPreview] = useState<string | null>(null)
    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview)
        },
        [preview]
    )
    const shown = value ? (preview ?? value) : null
    // 올리는 중에 화면을 떠나면 늦게 만든 미리보기 주소를 바로 놓아 준다
    const alive = useRef(true)
    useEffect(
        () => () => {
            alive.current = false
        },
        []
    )

    const pick = async (file: File | undefined) => {
        if (!file) return
        setError('')
        setBusy(true)
        onBusyChange?.(true)
        try {
            const got = await upload(file, maxEdge)
            if (typeof got === 'string') {
                setPreview(null)
                onChange(got)
            } else if (!alive.current) {
                URL.revokeObjectURL(got.preview)
            } else {
                setPreview(got.preview)
                onChange(got.value)
            }
        } catch (e) {
            setError(photoErrorMessage(e))
        } finally {
            setBusy(false)
            onBusyChange?.(false)
            if (input.current) input.current.value = ''
        }
    }

    const shownError = error || formError
    // 안내와 오류는 버튼 설명으로 읽힌다
    const describedBy =
        [hint ? hintId : null, shownError ? errorId : null]
            .filter(Boolean)
            .join(' ') || undefined

    return (
        <div className="flex flex-col gap-8">
            {/* 칸 이름은 버튼 이름에 붙여 한 번만 읽힌다. 파일 입력에 label 을 달면
                화면 읽기 프로그램이 같은 칸을 두 번(입력·버튼) 읽는다(C-QA12) */}
            <p
                id={labelId}
                className="text-body2-semibold text-gray-7">
                {label}
                {!required && <span className="text-gray-5"> (선택)</span>}
            </p>
            {hint && (
                <p
                    id={hintId}
                    className="text-caption-medium text-gray-5">
                    {hint}
                </p>
            )}
            <div className="flex items-center gap-12">
                {shown ? (
                    <img
                        src={shown}
                        alt={`${label} 미리보기`}
                        className="rounded-8 bg-gray-2 h-80 w-80 object-cover"
                    />
                ) : (
                    <div
                        aria-hidden="true"
                        className="rounded-8 bg-gray-1 text-caption-medium text-gray-5 flex h-80 w-80 items-center justify-center">
                        사진 없음
                    </div>
                )}
                <div className="flex flex-col gap-8">
                    <button
                        type="button"
                        id={actionId}
                        aria-labelledby={`${labelId} ${actionId}`}
                        aria-describedby={describedBy}
                        disabled={busy}
                        onClick={() => input.current?.click()}
                        className={buttonClass({
                            color: 'weak',
                            size: 'sm',
                            off: busy
                        })}>
                        {busy
                            ? '올리는 중…'
                            : value
                              ? '사진 바꾸기'
                              : '사진 고르기'}
                    </button>
                    {value && !required && !busy && (
                        <button
                            type="button"
                            id={removeId}
                            aria-labelledby={`${labelId} ${removeId}`}
                            onClick={() => onChange(null)}
                            className="text-caption-medium text-gray-6 min-h-32 underline">
                            사진 빼기
                        </button>
                    )}
                </div>
            </div>
            <input
                ref={input}
                id={id}
                type="file"
                accept="image/*"
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
                onChange={e => void pick(e.target.files?.[0])}
            />
            {shownError && (
                <p
                    id={errorId}
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {shownError}
                </p>
            )}
        </div>
    )
}
