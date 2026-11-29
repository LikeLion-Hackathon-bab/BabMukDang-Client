import {
    BaseModal,
    type BaseModalChildrenProps
} from '@/components/modals/BaseModal'

// 공고 수정·취소 확인 대화상자(대기실 '매칭 취소하기'와 같은 모양)
export function AnnouncementConfirm({
    open,
    id,
    title,
    description,
    confirmText,
    pendingText,
    cancelText = '그만두기',
    pending,
    onConfirm,
    onClose
}: {
    open: boolean
    id: string
    title: string
    description: string
    confirmText: string
    pendingText: string
    cancelText?: string
    pending: boolean
    onConfirm: () => void
    onClose: () => void
}) {
    return (
        <BaseModal
            open={open}
            id={id}
            onClose={onClose}>
            <ConfirmContent
                title={title}
                description={description}
                confirmText={confirmText}
                pendingText={pendingText}
                cancelText={cancelText}
                pending={pending}
                onConfirm={onConfirm}
            />
        </BaseModal>
    )
}

function ConfirmContent({
    titleId,
    onClose,
    title,
    description,
    confirmText,
    pendingText,
    cancelText,
    pending,
    onConfirm
}: BaseModalChildrenProps & {
    title: string
    description: string
    confirmText: string
    pendingText: string
    cancelText: string
    pending: boolean
    onConfirm: () => void
}) {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto flex w-full max-w-400 flex-col items-center gap-20 bg-white px-20 py-24">
            <div className="flex flex-col items-center gap-8">
                <span
                    id={titleId}
                    className="text-title2-bold text-center text-black">
                    {title}
                </span>
                <span className="text-body2-semibold text-gray-6 text-center break-keep whitespace-pre-line">
                    {description}
                </span>
            </div>
            <div className="flex w-full gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 flex-1 rounded-full">
                    {cancelText}
                </button>
                <button
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                    className="bg-gray-7 text-body1-semibold min-h-44 flex-1 rounded-full text-white disabled:opacity-60">
                    {pending ? pendingText : confirmText}
                </button>
            </div>
        </div>
    )
}
