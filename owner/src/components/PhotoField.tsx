import { useId, useRef, useState } from 'react'
import { buttonClass } from '@/components/shared/buttonStyle'
import { photoErrorMessage, uploadPhoto } from '@owner/lib/photo'

// 사진 한 장 고르기: 고르면 바로 올리고 주소를 넘긴다
export function PhotoField({
    label,
    hint,
    value,
    onChange,
    onBusyChange,
    maxEdge,
    required = false,
    upload = uploadPhoto
}: {
    label: string
    hint?: string
    value: string | null
    onChange: (url: string | null) => void
    onBusyChange?: (busy: boolean) => void
    maxEdge?: number
    required?: boolean
    upload?: (file: File, maxEdge?: number) => Promise<string>
}) {
    const id = useId()
    const input = useRef<HTMLInputElement>(null)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')

    const pick = async (file: File | undefined) => {
        if (!file) return
        setError('')
        setBusy(true)
        onBusyChange?.(true)
        try {
            onChange(await upload(file, maxEdge))
        } catch (e) {
            setError(photoErrorMessage(e))
        } finally {
            setBusy(false)
            onBusyChange?.(false)
            if (input.current) input.current.value = ''
        }
    }

    return (
        <div className="flex flex-col gap-8">
            <label
                htmlFor={id}
                className="text-body2-semibold text-gray-7">
                {label}
                {!required && <span className="text-gray-5"> (선택)</span>}
            </label>
            {hint && <p className="text-caption-medium text-gray-5">{hint}</p>}
            <div className="flex items-center gap-12">
                {value ? (
                    <img
                        src={value}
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
                onChange={e => void pick(e.target.files?.[0])}
            />
            {error && (
                <p
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {error}
                </p>
            )}
        </div>
    )
}
