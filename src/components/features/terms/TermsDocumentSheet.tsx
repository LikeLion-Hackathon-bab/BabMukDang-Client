import { useRef } from 'react'
import { useDialogFocus } from '@/hooks/useDialogFocus'
import type { TermsDocument } from '@/apis/terms'

// 약관 본문을 화면 전체로 띄운다. onAgree 가 있으면 아래에 "동의하기"를 둔다.
export function TermsDocumentSheet({
    doc,
    onClose,
    onAgree,
    agreeLabel = '동의하기',
    busy = false
}: {
    doc: TermsDocument | null
    onClose: () => void
    onAgree?: () => void
    agreeLabel?: string
    busy?: boolean
}) {
    const ref = useRef<HTMLDivElement | null>(null)
    useDialogFocus(ref, Boolean(doc), onClose)
    if (!doc) return null
    return (
        <div
            ref={ref}
            role="dialog"
            aria-modal="true"
            aria-labelledby="terms-sheet-title"
            className="inset-x-app fixed inset-y-0 z-2000 flex flex-col bg-white">
            <div className="border-gray-2 flex items-center justify-between border-b px-20 py-12">
                <h2
                    id="terms-sheet-title"
                    className="text-body1-semibold text-black">
                    {doc.title}
                </h2>
                <button
                    type="button"
                    onClick={onClose}
                    className="text-body1-medium text-gray-6 -mr-8 min-h-44 px-8">
                    닫기
                </button>
            </div>
            <div className="flex-1 overflow-y-auto px-20 py-16">
                <p className="text-caption-medium text-gray-5 mb-12">
                    시행일 {doc.version}
                </p>
                <p className="text-body2-medium text-gray-7 break-keep whitespace-pre-line">
                    {doc.content}
                </p>
            </div>
            {onAgree && (
                <div className="px-20 pt-12 pb-32">
                    <button
                        type="button"
                        onClick={() => !busy && onAgree()}
                        aria-disabled={busy || undefined}
                        aria-busy={busy || undefined}
                        className="bg-primary-700 text-body1-semibold w-full rounded-full py-14 text-white aria-disabled:opacity-60">
                        {agreeLabel}
                    </button>
                </div>
            )}
        </div>
    )
}
