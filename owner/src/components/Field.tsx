import { useId, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

const INPUT =
    'rounded-12 border-gray-2 text-body1-medium text-gray-8 placeholder:text-gray-4 w-full border bg-white px-14 py-12 focus:border-gray-6 focus:outline-none'

type Common = {
    label: string
    hint?: ReactNode
    error?: string
    optional?: boolean
    count?: { value: number; max: number }
}

function Frame({
    id,
    label,
    hint,
    error,
    optional,
    count,
    children
}: Common & { id: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-6">
            <div className="flex items-end justify-between gap-8">
                <label
                    htmlFor={id}
                    className="text-body2-semibold text-gray-7">
                    {label}
                    {optional && <span className="text-gray-5"> (선택)</span>}
                </label>
                {count && (
                    <span
                        aria-hidden="true"
                        className={cn(
                            'text-caption-medium',
                            count.value > count.max
                                ? 'text-primary-700'
                                : 'text-gray-5'
                        )}>
                        {count.value}/{count.max}
                    </span>
                )}
            </div>
            {children}
            {hint && !error && (
                <p
                    id={`${id}-hint`}
                    className="text-caption-medium text-gray-5">
                    {hint}
                </p>
            )}
            {error && (
                <p
                    id={`${id}-error`}
                    role="alert"
                    className="text-caption-medium text-primary-700">
                    {error}
                </p>
            )}
        </div>
    )
}

export function TextField({
    value,
    onChange,
    type = 'text',
    inputMode,
    placeholder,
    autoComplete,
    maxLength,
    ...common
}: Common & {
    value: string
    onChange: (v: string) => void
    type?: 'text' | 'tel' | 'url' | 'datetime-local'
    inputMode?: 'text' | 'numeric' | 'tel' | 'url'
    placeholder?: string
    autoComplete?: string
    maxLength?: number
}) {
    const id = useId()
    return (
        <Frame
            id={id}
            {...common}>
            <input
                id={id}
                type={type}
                value={value}
                inputMode={inputMode}
                placeholder={placeholder}
                autoComplete={autoComplete}
                maxLength={maxLength}
                aria-invalid={common.error ? true : undefined}
                aria-describedby={
                    common.error
                        ? `${id}-error`
                        : common.hint
                          ? `${id}-hint`
                          : undefined
                }
                onChange={e => onChange(e.target.value)}
                className={INPUT}
            />
        </Frame>
    )
}

export function TextArea({
    value,
    onChange,
    placeholder,
    rows = 5,
    ...common
}: Common & {
    value: string
    onChange: (v: string) => void
    placeholder?: string
    rows?: number
}) {
    const id = useId()
    return (
        <Frame
            id={id}
            {...common}>
            <textarea
                id={id}
                value={value}
                rows={rows}
                placeholder={placeholder}
                aria-invalid={common.error ? true : undefined}
                aria-describedby={
                    common.error
                        ? `${id}-error`
                        : common.hint
                          ? `${id}-hint`
                          : undefined
                }
                onChange={e => onChange(e.target.value)}
                className={cn(INPUT, 'resize-none')}
            />
        </Frame>
    )
}
