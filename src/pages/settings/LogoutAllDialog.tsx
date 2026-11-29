import type { BaseModalChildrenProps } from '@/components'

/** 모든 기기 로그아웃 확인 창 내용. BaseModal 안에 넣는다. */
export function LogoutAllDialog({
    titleId,
    onClose,
    onConfirm,
    pending,
    error
}: BaseModalChildrenProps & {
    onConfirm: () => void
    pending: boolean
    error: string | null
}) {
    return (
        <div className="shadow-drop-1 rounded-16 mx-auto flex w-full max-w-400 flex-col items-center gap-20 bg-white px-20 py-24">
            <div className="flex flex-col items-center gap-8">
                <span
                    id={titleId}
                    className="text-title2-bold text-center text-black">
                    모든 기기에서 로그아웃할까요?
                </span>
                <span className="text-body2-semibold text-gray-6 text-center">
                    이 기기를 포함해 로그인한 모든 기기에서 로그아웃돼요. 다른
                    기기는 알림도 더 받지 않아요.
                </span>
                {error && (
                    <span
                        role="alert"
                        className="text-caption-medium text-primary-700 text-center">
                        {error}
                    </span>
                )}
            </div>
            <div className="flex w-full gap-10">
                <button
                    type="button"
                    onClick={onClose}
                    className="bg-gray-2 text-body1-semibold text-gray-7 min-h-44 flex-1 rounded-full">
                    취소
                </button>
                <button
                    type="button"
                    disabled={pending}
                    onClick={onConfirm}
                    className="bg-gray-7 text-body1-semibold min-h-44 flex-1 rounded-full text-white disabled:opacity-60">
                    {pending ? '로그아웃하는 중…' : '모두 로그아웃'}
                </button>
            </div>
        </div>
    )
}
