import { useId, useState } from 'react'

import { ConfirmDialog } from '@/components/shared/SheetDialog'

const MAX = 500

// 관리자 처리 확인 창. required 면 사유를 적어야 보낸다.
export function ReasonDialog({
    title,
    description,
    confirmText,
    danger = false,
    required,
    pending,
    error,
    onConfirm,
    onClose,
    max = MAX,
    requiredLabel = '처리 사유(꼭 적어 주세요)',
    optionalLabel = '메모(선택)',
    requiredError = '처리 사유를 적어 주세요.',
    placeholder
}: {
    title: string
    description: string
    confirmText: string
    danger?: boolean
    required: boolean
    pending: boolean
    error: string | null
    onConfirm: (reason: string) => void
    onClose: () => void
    max?: number
    requiredLabel?: string
    optionalLabel?: string
    /** 꼭 적어야 하는데 비었을 때 문구 */
    requiredError?: string
    placeholder?: string
}) {
    const [reason, setReason] = useState('')
    const [localError, setLocalError] = useState<string | null>(null)
    const id = useId()
    const submit = () => {
        const trimmed = reason.trim()
        if (required && !trimmed) {
            setLocalError(requiredError)
            return
        }
        setLocalError(null)
        onConfirm(trimmed)
    }
    return (
        <ConfirmDialog
            title={title}
            description={description}
            confirmText={pending ? '처리하는 중…' : confirmText}
            danger={danger}
            pending={pending}
            error={localError ?? error}
            onConfirm={submit}
            onClose={onClose}>
            <div className="flex flex-col gap-8">
                <label
                    htmlFor={id}
                    className="text-caption-medium text-gray-6">
                    {required ? requiredLabel : optionalLabel}
                </label>
                <textarea
                    id={id}
                    value={reason}
                    rows={3}
                    maxLength={max}
                    required={required}
                    aria-required={required}
                    onChange={e => {
                        setReason(e.target.value)
                        setLocalError(null)
                    }}
                    placeholder={
                        placeholder ??
                        (required
                            ? '예: 같은 광고 글을 여러 번 올림'
                            : '남길 메모가 있으면 적어 주세요.')
                    }
                    className="rounded-12 border-gray-2 text-body1-medium placeholder:text-gray-4 resize-none border px-12 py-12"
                />
            </div>
        </ConfirmDialog>
    )
}
